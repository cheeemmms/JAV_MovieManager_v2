#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""JAV MovieManager v2 内部抓取引擎。

对外只暴露 JSONL 事件流（stdout），由 .NET 后端消费：
  {"type":"log","level":"info","message":"..."}
  {"type":"progress","phase":"star|movie","current":1,"total":10,"label":"..."}
  {"type":"result", ...}
  {"type":"done","summary":{...}}
  {"type":"error","message":"..."}

子命令：
  newmovie_scan  参考 NewMovie：Playwright 抓 JavBus 女优页新作
  javsp_scan     参考 JavSP：多站点抓取影片元数据、写 NFO/图片
"""
import argparse
import io
import json
import logging
import os
import random
import re
import shutil
import sys
import tempfile
import time
from pathlib import Path


_OUT = sys.stdout
try:
    _OUT.reconfigure(encoding="utf-8")
except Exception:
    pass


def emit(obj):
    _OUT.write(json.dumps(obj, ensure_ascii=False) + "\n")
    _OUT.flush()


class _LogCapture(io.TextIOBase):
    """把 print / 第三方库写到 stdout 的文本转换为日志事件。"""

    def __init__(self):
        self._buf = ""

    def writable(self):
        return True

    def write(self, text):
        if not text:
            return 0
        self._buf += str(text)
        while "\n" in self._buf:
            line, self._buf = self._buf.split("\n", 1)
            line = line.strip("\r").strip()
            if line:
                emit({"type": "log", "level": "info", "message": line})
        return len(text)

    def flush(self):
        pass


class _JsonLogHandler(logging.Handler):
    def emit(self, record):
        try:
            message = record.getMessage()
            if record.exc_info:
                message = message + "\n" + self.format(record)
            level = {
                logging.DEBUG: "debug",
                logging.INFO: "info",
                logging.WARNING: "warn",
                logging.ERROR: "error",
                logging.CRITICAL: "error",
            }.get(record.levelno, "info")
            for line in message.splitlines():
                if line.strip():
                    emit({"type": "log", "level": level, "message": line.rstrip()})
        except Exception:
            pass


def setup_logging():
    root = logging.getLogger()
    root.handlers = [_JsonLogHandler()]
    root.setLevel(logging.INFO)
    sys.stdout = _LogCapture()


def log(level, message):
    emit({"type": "log", "level": level, "message": message})


# ---------------------------------------------------------------- newmovie_scan

def _browser_candidates():
    """动态收集本机 Chrome/Edge 可执行文件候选路径，不写死盘符或用户目录。"""
    candidates = []

    def add(path):
        if path:
            normalized = os.path.normpath(os.path.expandvars(str(path).strip().strip('"')))
            if normalized not in candidates:
                candidates.append(normalized)

    # 1) 注册表 App Paths（Chrome / Edge 安装时写入）
    if os.name == "nt":
        try:
            import winreg
            subkeys = [
                r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe",
                r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe",
            ]
            views = [winreg.KEY_WOW64_64KEY, winreg.KEY_WOW64_32KEY]
            for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
                for subkey in subkeys:
                    for view in views:
                        try:
                            with winreg.OpenKey(hive, subkey, 0, winreg.KEY_READ | view) as key:
                                value, _ = winreg.QueryValueEx(key, "")
                                add(value)
                        except OSError:
                            pass
        except Exception:
            pass

    # 2) PATH 中的命令
    for name in ("chrome.exe", "msedge.exe", "chrome", "msedge", "google-chrome", "chromium", "chromium-browser"):
        add(shutil.which(name))

    # 3) 标准安装目录（从环境变量推导，兼容不同盘符/用户目录）
    if os.name == "nt":
        roots = [
            os.environ.get("PROGRAMFILES"),
            os.environ.get("PROGRAMW6432"),
            os.environ.get("PROGRAMFILES(X86)"),
            os.environ.get("LOCALAPPDATA"),
        ]
        relative_paths = [
            r"Google\Chrome\Application\chrome.exe",
            r"Google\Chrome Beta\Application\chrome.exe",
            r"Chromium\Application\chrome.exe",
            r"Microsoft\Edge\Application\msedge.exe",
        ]
        for root in roots:
            if not root:
                continue
            for rel in relative_paths:
                add(os.path.join(root, rel))
    else:
        for path in (
            "/usr/bin/google-chrome",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/usr/bin/microsoft-edge",
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        ):
            add(path)
    return candidates


def _find_system_browser():
    for path in _browser_candidates():
        if os.path.isfile(path):
            return path
    return None


def _start_browser(playwright, proxy, headless):
    launch_options = {"headless": headless}
    if proxy:
        launch_options["proxy"] = {"server": proxy}

    browser = None
    system_browser = _find_system_browser()
    if system_browser:
        try:
            opts = dict(launch_options, executable_path=system_browser)
            browser = playwright.chromium.launch(**opts)
        except Exception as e:
            log("warn", f"系统浏览器启动失败，尝试 Playwright 自带 Chromium: {e}")
    if browser is None:
        try:
            browser = playwright.chromium.launch(**launch_options)
        except Exception as e:
            raise RuntimeError(
                "无法启动浏览器：未找到可用的系统 Chrome/Edge，且 Playwright 自带 Chromium 不可用。"
                "请安装 Google Chrome 或 Microsoft Edge 后重试。"
            ) from e

    context = browser.new_context()
    try:
        from playwright_stealth import StealthConfig, stealth_sync
        stealth_sync(context, StealthConfig(navigator_languages=False))
    except Exception:
        pass
    page = context.new_page()
    page.set_default_timeout(30000)
    return browser, page


def _parse_release_date(raw):
    text = (raw or "").strip()
    if len(text) > 10:
        text = text[-10:]
    return text


def newmovie_scan(cfg):
    from playwright.sync_api import sync_playwright
    from bs4 import BeautifulSoup
    import arrow

    stars = cfg.get("stars") or []
    start_date = cfg.get("startDate") or ""
    proxy = (cfg.get("proxy") or "").strip() or None
    headless = bool(cfg.get("headless", True))
    delay_min = float(cfg.get("delayMin", 3))
    delay_max = float(cfg.get("delayMax", 7))

    cutoff = arrow.get(start_date, "YYYY-MM-DD")
    log("info", f"开始检查 {len(stars)} 位老师的新作，起始日期 {start_date}")

    total_new = 0
    completed = 0
    browser = None
    page = None
    pw = None
    try:
        pw = sync_playwright().start()
        browser, page = _start_browser(pw, proxy, headless)

        for idx, star in enumerate(stars, 1):
            name = star.get("name", "未知")
            uid = str(star.get("id", "")).strip()
            emit({"type": "progress", "phase": "star", "current": idx, "total": len(stars), "label": name})

            if not uid:
                log("warn", f"[{idx}/{len(stars)}] {name}: 缺少 JavBus UID，跳过")
                completed += 1
                continue

            if idx > 1 and delay_max > 0:
                time.sleep(random.uniform(delay_min, delay_max))

            url = f"https://www.javbus.com/star/{uid}"
            log("info", f"[{idx}/{len(stars)}] 正在检查: {name} ({uid})")
            try:
                if not page or page.is_closed():
                    browser, page = _start_browser(pw, proxy, headless)

                page.set_default_timeout(30000)
                page.goto(url, wait_until="domcontentloaded")
                soup = BeautifulSoup(page.content(), "html.parser")

                found = 0
                for item in soup.select("a.movie-box"):
                    title_elem = item.select_one(".photo-frame img")
                    title = title_elem.get("title", "") if title_elem else ""
                    movie_url = item.get("href", "")
                    if movie_url and not movie_url.startswith("http"):
                        movie_url = f"https://www.javbus.com{movie_url}"

                    date_elems = item.select("date")
                    raw_date = _parse_release_date(date_elems[-1].text.strip() if date_elems else "")
                    try:
                        movie_date = arrow.get(raw_date, "YYYY-MM-DD")
                    except Exception:
                        try:
                            movie_date = arrow.get(raw_date)
                        except Exception:
                            continue
                    if movie_date < cutoff:
                        continue
                    if "VR" in title or "【VR】" in title:
                        continue

                    imdb_id = ""
                    if movie_url:
                        m = re.search(r"/([A-Za-z0-9_-]+)(?:[/?#]|$)", movie_url.split(".com", 1)[-1])
                        if m:
                            imdb_id = m.group(1).upper()
                    if not imdb_id:
                        m = re.search(r"([A-Za-z]{2,10}[-_]?\d{2,5})", title)
                        imdb_id = m.group(1).upper() if m else ""

                    found += 1
                    total_new += 1
                    emit({
                        "type": "result",
                        "starName": name,
                        "starId": uid,
                        "imdbId": imdb_id,
                        "title": title,
                        "releaseDate": raw_date,
                        "url": movie_url,
                    })

                if found:
                    log("success", f"{name}: 发现 {found} 部新作")
                else:
                    log("info", f"{name}: 没有新作")
                completed += 1
            except Exception as e:
                log("error", f"{name}: 抓取失败 - {e}")
                completed += 1
                try:
                    if browser:
                        browser.close()
                except Exception:
                    pass
                try:
                    browser, page = _start_browser(pw, proxy, headless)
                except Exception:
                    page = None
    finally:
        try:
            if browser:
                browser.close()
        except Exception:
            pass
        try:
            if pw:
                pw.stop()
        except Exception:
            pass

    emit({"type": "done", "summary": {"totalStars": len(stars), "completedStars": completed, "newReleases": total_new}})


# ---------------------------------------------------------------- javsp_scan

def _deep_merge(base, override):
    for key, value in (override or {}).items():
        if isinstance(value, dict) and isinstance(base.get(key), dict):
            _deep_merge(base[key], value)
        else:
            base[key] = value
    return base


def _normalize_proxy(value):
    if not value:
        return None
    value = str(value).strip()
    if not value:
        return None
    if re.fullmatch(r"\d{2,5}", value):
        return f"http://127.0.0.1:{value}"
    if "://" not in value:
        return f"http://{value}"
    return value


def _write_nfo(movie_dir, avid, info):
    from xml.etree import ElementTree as ET

    title = f"{avid} {info.title}" if info.title else avid
    nfo = ET.Element("movie")
    ET.SubElement(nfo, "title").text = title
    if info.plot:
        ET.SubElement(nfo, "plot").text = info.plot
    if info.publish_date:
        ET.SubElement(nfo, "year").text = str(info.publish_date)[:4]
        ET.SubElement(nfo, "release").text = str(info.publish_date)
        ET.SubElement(nfo, "premiered").text = str(info.publish_date)
    if info.duration:
        ET.SubElement(nfo, "runtime").text = str(info.duration)
    if info.producer:
        ET.SubElement(nfo, "studio").text = info.producer
    if info.director:
        ET.SubElement(nfo, "director").text = info.director
    genre = info.genre_norm or info.genre or []
    if isinstance(genre, str):
        genre = [genre]
    for g in genre:
        if g:
            ET.SubElement(nfo, "genre").text = g
            ET.SubElement(nfo, "tag").text = g
    for a in (info.actress or []):
        if a:
            act = ET.SubElement(nfo, "actor")
            ET.SubElement(act, "name").text = a
    ET.SubElement(nfo, "mpaa").text = "NC-17"
    ET.SubElement(nfo, "country").text = "日本"
    ET.SubElement(nfo, "uniqueid", {"type": "num", "default": "true"}).text = avid

    rough = ET.tostring(nfo, encoding="unicode")
    nfo_path = os.path.join(movie_dir, f"{avid}.nfo")
    tmp_path = nfo_path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>\n')
        f.write(rough)
    os.replace(tmp_path, nfo_path)
    return nfo_path


def _download_images(movie_dir, avid, info):
    fanart_path = os.path.join(movie_dir, f"{avid}-fanart.jpg")
    poster_path = os.path.join(movie_dir, f"{avid}-poster.jpg")
    cover_url = getattr(info, "big_cover", None) or info.cover
    if not cover_url:
        return None, None

    from javsp.web.base import download
    tmp_fanart = fanart_path + ".tmp"
    tmp_poster = poster_path + ".tmp"
    download(cover_url, tmp_fanart)
    os.replace(tmp_fanart, fanart_path)

    # 使用 JavSP 的 poster 裁剪逻辑：从横版 fanart 裁出竖版 poster（默认比例 1.42）
    try:
        from PIL import Image
        from javsp.cropper import get_cropper
        from javsp.config import Cfg

        cropper = get_cropper(Cfg().summarizer.cover.crop.engine)
        with Image.open(fanart_path) as fanart_image:
            cropped = cropper.crop(fanart_image)
            cropped.save(tmp_poster, format="JPEG")
        os.replace(tmp_poster, poster_path)
    except Exception as e:
        log("warn", f"{avid} 生成 poster 裁剪失败，退回使用 fanart: {e}")
        shutil.copyfile(fanart_path, tmp_poster)
        os.replace(tmp_poster, poster_path)
    return fanart_path, poster_path


def javsp_scan(cfg):
    try:
        import yaml
    except Exception:
        yaml = None

    javsp_dir = cfg.get("javspDir")
    if not javsp_dir or not os.path.isdir(javsp_dir):
        raise RuntimeError(f"JavSP 目录不存在: {javsp_dir}")
    os.chdir(javsp_dir)
    sys.path.insert(0, javsp_dir)
    if _OUT is not None:
        pass

    overrides = cfg.get("javsp") or {}
    proxy = _normalize_proxy(overrides.get("proxyUrl"))
    selection = {
        "normal": overrides.get("normalCrawlers") or ["javbus", "javdb", "mgstage", "prestige", "jav321", "avsox"],
        "fc2": overrides.get("fc2Crawlers") or ["fc2", "javdb", "avsox", "javmenu", "fc2ppvdb"],
        "cid": overrides.get("cidCrawlers") or ["fanza"],
    }

    if proxy:
        os.environ["JAVSP_NETWORK.PROXY_SERVER"] = proxy

    config_path = None
    if yaml is not None:
        with open(os.path.join(javsp_dir, "config.yml"), "r", encoding="utf-8") as f:
            base = yaml.safe_load(f) or {}
        override_cfg = {
            "network": {
                "proxy_server": proxy,
                "timeout": f"PT{int(overrides.get('timeoutSeconds', 10))}S",
                "retry": int(overrides.get("retry", 3)),
            },
            "crawler": {
                "selection": selection,
                "hardworking": bool(overrides.get("hardworking", True)),
                "sleep_after_scraping": f"PT{int(overrides.get('sleepSeconds', 1))}S",
                "normalize_actress_name": bool(overrides.get("normalizeActressName", True)),
            },
            "summarizer": {
                "move_files": False,
                "cover": {"highres": bool(overrides.get("highresCover", True))},
            },
            "translator": {"engine": None},
            "other": {"interactive": False, "check_update": False, "auto_update": False},
        }
        _deep_merge(base, override_cfg)
        fd, config_path = tempfile.mkstemp(prefix="javm_javsp_", suffix=".yml")
        os.close(fd)
        with open(config_path, "w", encoding="utf-8") as f:
            yaml.safe_dump(base, f, allow_unicode=True, sort_keys=False)

    if config_path:
        sys.argv = ["engine", "-c", config_path]
    else:
        sys.argv = ["engine"]

    # 静默 tqdm 下载进度条，保持日志窗口干净
    try:
        import tqdm as _tqdm_module
        _orig_tqdm_init = _tqdm_module.tqdm.__init__

        def _quiet_tqdm_init(self, *args, **kwargs):
            kwargs["disable"] = True
            _orig_tqdm_init(self, *args, **kwargs)

        _tqdm_module.tqdm.__init__ = _quiet_tqdm_init
    except Exception:
        pass

    from javsp.config import Cfg
    from javsp.datatype import MovieInfo
    from javsp.avid import get_id, guess_av_type

    try:
        c = Cfg()
        crawlers = {
            "normal": [x.value if hasattr(x, "value") else str(x) for x in c.crawler.selection.normal],
            "fc2": [x.value if hasattr(x, "value") else str(x) for x in c.crawler.selection.fc2],
            "cid": [x.value if hasattr(x, "value") else str(x) for x in c.crawler.selection.cid],
        }
        log("info", f"引擎就绪：代理={proxy or '直连'}，抓取源={crawlers['normal']}")

        def make_info(avid, data_src):
            if data_src == "cid":
                m = MovieInfo(cid=avid)
                m.cid = avid
                return m
            m = MovieInfo(avid)
            m.dvdid = avid
            return m

        from concurrent.futures import ThreadPoolExecutor, as_completed

        def crawl_one(query_id, data_src, names):
            raw = {}

            def _work(name):
                try:
                    mod = __import__(f"javsp.web.{name}", fromlist=["parse_data"])
                    m = make_info(query_id, data_src)
                    if hasattr(mod, "parse_clean_data"):
                        mod.parse_clean_data(m)
                    else:
                        mod.parse_data(m)
                    return name, m
                except Exception as e:
                    log("debug", f"[{name}] {query_id} 抓取失败: {e!r}")
                    return name, None

            with ThreadPoolExecutor(max_workers=min(max(len(names), 1), 6)) as ex:
                futs = {ex.submit(_work, n): n for n in names}
                for fut in as_completed(futs):
                    name, m = fut.result()
                    if m is not None and getattr(m, "title", None):
                        raw[name] = m
            if not raw:
                return None

            final = make_info(query_id, data_src)
            attrs = [a for a in dir(final) if not a.startswith("_")]
            covers, big_covers = [], []
            for m in raw.values():
                for attr in attrs:
                    inc = getattr(m, attr, None)
                    if inc in (None, "", [], {}):
                        continue
                    cur = getattr(final, attr, None)
                    if attr == "cover":
                        if inc not in covers:
                            covers.append(inc)
                    elif attr == "big_cover":
                        if inc not in big_covers:
                            big_covers.append(inc)
                    elif attr in ("genre", "genre_norm", "actress", "actress_pics"):
                        if not cur:
                            setattr(final, attr, inc)
                    elif attr == "uncensored":
                        if cur is None:
                            setattr(final, attr, inc)
                    else:
                        if not cur:
                            setattr(final, attr, inc)
            if covers:
                final.cover = covers[0]
            if big_covers:
                final.big_cover = big_covers[0]
            if not final.cover or not final.title:
                return None
            return final

        targets = cfg.get("targets") or []
        force = bool(cfg.get("force", False))
        write_nfo_enabled = bool(cfg.get("writeNfo", True))
        download_images_enabled = bool(cfg.get("downloadImages", True))
        total = len(targets)
        ok_count = skipped_count = failed_count = 0

        for idx, target in enumerate(targets, 1):
            imdb_id = str(target.get("imdbId") or "").strip()
            video_path = str(target.get("videoPath") or "").strip()
            has_nfo = bool(target.get("hasNfo", False))
            emit({"type": "progress", "phase": "movie", "current": idx, "total": total, "label": imdb_id})

            if not imdb_id or not video_path:
                failed_count += 1
                res = {"imdbId": imdb_id, "title": "", "status": "failed", "error": "目标缺少番号或文件路径"}
                emit({"type": "result", **res})
                continue

            try:
                if has_nfo and not force:
                    skipped_count += 1
                    log("info", f"[{idx}/{total}] {imdb_id} 已有 NFO，跳过")
                    emit({"type": "result", "imdbId": imdb_id, "title": "", "status": "skipped", "error": "已有 NFO"})
                    continue

                log("info", f"[{idx}/{total}] 开始刮削 {imdb_id}")
                try:
                    query_id = get_id(video_path) or imdb_id
                except Exception:
                    query_id = imdb_id
                data_src = guess_av_type(query_id)
                names = crawlers.get(data_src, crawlers["normal"])
                info = crawl_one(query_id, data_src, names)
                if info is None:
                    failed_count += 1
                    log("warn", f"[{idx}/{total}] {imdb_id} 未获取到元数据（{query_id} / {data_src}）")
                    emit({"type": "result", "imdbId": imdb_id, "title": "", "status": "failed", "error": "所有抓取源均未返回元数据"})
                    continue

                movie_dir = os.path.dirname(video_path)
                nfo_path = None
                if write_nfo_enabled:
                    nfo_path = _write_nfo(movie_dir, imdb_id, info)

                fanart_path = poster_path = None
                image_error = None
                if download_images_enabled:
                    try:
                        fanart_path, poster_path = _download_images(movie_dir, imdb_id, info)
                    except Exception as e:
                        image_error = f"图片下载失败: {e}"
                        log("warn", f"[{idx}/{total}] {imdb_id} {image_error}")

                ok_count += 1
                genre = info.genre_norm or info.genre or []
                if isinstance(genre, str):
                    genre = [genre]
                result = {
                    "type": "result",
                    "imdbId": imdb_id,
                    "queryId": query_id,
                    "status": "ok",
                    "title": info.title or "",
                    "plot": info.plot or "",
                    "releaseDate": str(info.publish_date) if info.publish_date else "",
                    "duration": str(info.duration) if info.duration else "",
                    "studio": info.producer or "",
                    "director": info.director or "",
                    "genres": list(genre),
                    "actors": list(info.actress or []),
                    "posterPath": poster_path,
                    "fanartPath": fanart_path,
                    "nfoPath": nfo_path,
                    "hasNfoWritten": write_nfo_enabled,
                    "error": image_error,
                }
                log("success", f"[{idx}/{total}] {imdb_id} 刮削成功: {info.title}")
                emit(result)
            except Exception as e:
                failed_count += 1
                log("error", f"[{idx}/{total}] {imdb_id} 处理失败: {e!r}")
                emit({"type": "result", "imdbId": imdb_id, "title": "", "status": "failed", "error": str(e)})

        emit({"type": "done", "summary": {"total": total, "ok": ok_count, "skipped": skipped_count, "failed": failed_count}})
    finally:
        if config_path:
            try:
                os.unlink(config_path)
            except Exception:
                pass


def main():
    parser = argparse.ArgumentParser(description="JAV MovieManager internal scraper engine")
    parser.add_argument("--input", required=True, help="JSON 输入配置路径")
    args = parser.parse_args()

    with open(args.input, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    setup_logging()
    command = cfg.get("command")
    try:
        if command == "newmovie_scan":
            newmovie_scan(cfg)
        elif command == "javsp_scan":
            javsp_scan(cfg)
        else:
            raise RuntimeError(f"未知 command: {command}")
    except Exception as e:
        logging.getLogger("engine").exception("engine failed")
        emit({"type": "error", "message": str(e)})
        sys.exit(1)


if __name__ == "__main__":
    main()
