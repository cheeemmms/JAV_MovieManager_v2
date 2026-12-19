#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""JAV MovieManager v2 — JavSP 桥接脚本（薄层，不改动 JavSP 内部）

用法:
  python bridge.py --dir <扫描目录> [--proxy <host:port|port>] [--dvdid <番号>] [--crawlers a,b,c] [--force]

行为:
  - 对目录下每个影片文件用 JavSP 的 avid.get_id 提取番号，并发调用各站点抓取器，汇总元数据
  - 下载封面/背景图到影片所在目录，命名为 {番号}-fanart.jpg / {番号}-poster.jpg
  - 写一份"管理器兼容"的 NFO（{番号}.nfo）：补齐 <year> 与 <release>，不使用写反的有码/无码字段
  - 已存在 {番号}.nfo 时跳过（除非 --force），幂等
  - 末行输出 `***BRIDGE_RESULT*** {json}` 供 .NET 解析

注意:
  - 代理须由调用方在启动子进程前经环境变量 JAVSP_NETWORK_PROXY_SERVER 注入
    （JavSP 抓取器在导入时固化 proxy，所以本脚本必须把 sys.argv 设为无害值，且不在 import 前触碰宿主命令行）
  - 本脚本只调用各抓取器的 parse_data，不触发 JavSP 的 nfo 生成 / 文件搬运 / 翻译
"""
import sys
import os
import re
import json
import argparse
import logging
import shutil
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from xml.etree import ElementTree as ET

# 必须在 import JavSP 抓取器前准备好：JavSP 抓取器在导入时固化 proxy / 解析 argv
# 保留真实 argv 供后续 argparse 使用，仅在 import 期间替换为无害值，
# 避免 JavSP 误读宿主（.NET）命令行，同时不破坏 standalone 模式下的参数解析。
_ORIG_ARGV = sys.argv[:]

# JavSP 在导入 javsp.web.base 时即实例化 Cfg()（confz 会缓存首个实例）并据此固化 proxy。
# 因此代理环境变量必须在导入 JavSP 模块前就位——既支持宿主(.NET)已注入的环境变量，
# 也支持 standalone 模式下的 --proxy 命令行参数。否则 proxy 永不生效（中国直连必失败）。
def _extract_proxy_from_argv(argv):
    for i, a in enumerate(argv):
        if a == '--proxy' and i + 1 < len(argv):
            return argv[i + 1]
        if a.startswith('--proxy='):
            return a.split('=', 1)[1]
    return None

_proxy_arg = _extract_proxy_from_argv(_ORIG_ARGV)
if _proxy_arg:
    _proxy_arg = _proxy_arg if _proxy_arg.startswith('http') else f'http://{_proxy_arg}'
    os.environ['JAVSP_NETWORK_PROXY_SERVER'] = _proxy_arg

# 导入 JavSP 期间用无害 argv，防止其误读宿主（.NET）命令行
sys.argv = ['bridge']

from javsp.config import Cfg, CrawlerID
from javsp.datatype import MovieInfo
from javsp.avid import get_id, get_cid, guess_av_type
from javsp.web.base import download

logging.basicConfig(level=logging.INFO,
                    format='%(levelname)s:%(name)s:%(message)s')
logger = logging.getLogger('bridge')

VIDEO_EXT = {'.mp4', '.mkv', '.avi', '.wmv', '.ts', '.mov', '.flv', '.iso', '.m2ts', '.m2t', '.mpg', '.mpeg'}


def parse_proxy_arg(arg):
    """把 --proxy 规整为 http(s) URL；仅给端口时默认 127.0.0.1。"""
    if not arg:
        return None
    if re.fullmatch(r'\d{2,5}', arg):
        return f'http://127.0.0.1:{arg}'
    return arg if arg.startswith('http') else f'http://{arg}'


def scan_videos(root):
    """遍历目录，返回 {番号: 首个视频文件路径}；同时识别 cid 类型。

    保守护栏：番号须能从文件名本身匹配到（归一化 _/- 后仍是文件名的子串），
    否则丢弃，避免 JavSP get_id 回退到父目录名造成的误匹配（如临时目录名）。
    """
    movies = {}  # dvdid/cid -> (data_src, video_path)
    for dirpath, _, files in os.walk(root):
        for f in files:
            ext = Path(f).suffix.lower()
            if ext not in VIDEO_EXT:
                continue
            full = os.path.join(dirpath, f)
            stem_u = Path(f).stem.upper().replace('_', '-')
            try:
                avid = get_id(full)
            except Exception:
                avid = ''
            if avid and avid.replace('_', '-') not in stem_u:
                avid = ''  # 疑似从父目录名误匹配，丢弃
            data_src = None
            if avid:
                data_src = guess_av_type(avid)
            else:
                cid = get_cid(full)
                if cid:
                    avid, data_src = cid, 'cid'
            if not avid or not data_src:
                continue
            if avid not in movies:
                movies[avid] = (data_src, full)
    return movies


def _make_info(avid, data_src):
    if data_src == 'cid':
        m = MovieInfo(cid=avid)
        m.cid = avid
        return m
    m = MovieInfo(avid)
    m.dvdid = avid
    return m


def crawl_one(avid, data_src, crawlers):
    """并发调用各站点抓取器，按优先级汇总；返回合并后的 MovieInfo 或 None。"""
    raw = {}
    def _work(name):
        try:
            mod = __import__(f'javsp.web.{name}', fromlist=['parse_data'])
            m = _make_info(avid, data_src)
            mod.parse_data(m)
            return name, m
        except Exception as e:
            logger.debug(f'[{name}] {avid} 抓取失败: {e!r}')
            return name, None

    with ThreadPoolExecutor(max_workers=min(len(crawlers), 6)) as ex:
        futs = {ex.submit(_work, n): n for n in crawlers}
        for fut in as_completed(futs):
            name, m = fut.result()
            if m is not None and getattr(m, 'title', None):
                raw[name] = m

    if not raw:
        return None

    final = _make_info(avid, data_src)
    attrs = [a for a in dir(final) if not a.startswith('_')]
    covers, big_covers = [], []
    for m in raw.values():
        for attr in attrs:
            inc = getattr(m, attr, None)
            if inc in (None, '', [], {}):
                continue
            cur = getattr(final, attr, None)
            if attr == 'cover':
                if inc not in covers:
                    covers.append(inc)
            elif attr == 'big_cover':
                if inc not in big_covers:
                    big_covers.append(inc)
            elif attr in ('genre', 'genre_norm', 'actress', 'actress_pics'):
                if not cur:
                    setattr(final, attr, inc)
            elif attr == 'uncensored':
                if cur is None:
                    setattr(final, attr, inc)
            else:
                if not cur:
                    setattr(final, attr, inc)
    # 封面优先级：尽量避开带水印的 javdb 封面
    if covers:
        final.cover = covers[0]
    if big_covers:
        final.big_cover = big_covers[0]

    if not final.cover or not final.title:
        return None
    return final


def write_nfo(movie_dir, avid, info):
    """写一份管理器（XmlProcessor）兼容的 NFO：补 <year> 与 <release>。"""
    # 标题：番号放在首 token，供管理器从 title 提取 PK
    title = f"{avid} {info.title}" if info.title else avid
    nfo = ET.Element('movie')
    ET.SubElement(nfo, 'title').text = title
    if info.plot:
        ET.SubElement(nfo, 'plot').text = info.plot
    if info.publish_date:
        ET.SubElement(nfo, 'year').text = info.publish_date[:4]
        ET.SubElement(nfo, 'release').text = info.publish_date
        ET.SubElement(nfo, 'premiered').text = info.publish_date
    if info.duration:
        ET.SubElement(nfo, 'runtime').text = str(info.duration)
    if info.producer:
        ET.SubElement(nfo, 'studio').text = info.producer
    if info.director:
        ET.SubElement(nfo, 'director').text = info.director
    # 不使用 datatype.py:108 写反的有码/无码字段，避免错误 genre
    genre = info.genre_norm or info.genre or []
    if isinstance(genre, str):
        genre = [genre]
    for g in genre:
        if g:
            ET.SubElement(nfo, 'genre').text = g
            ET.SubElement(nfo, 'tag').text = g
    if info.actress:
        for a in info.actress:
            if a:
                act = ET.SubElement(nfo, 'actor')
                ET.SubElement(act, 'name').text = a
    ET.SubElement(nfo, 'mpaa').text = 'NC-17'
    ET.SubElement(nfo, 'country').text = '日本'
    ET.SubElement(nfo, 'uniqueid', {'type': 'num', 'default': 'true'}).text = avid

    rough = ET.tostring(nfo, encoding='unicode')
    nfo_path = os.path.join(movie_dir, f"{avid}.nfo")
    with open(nfo_path, 'w', encoding='utf-8') as f:
        f.write('<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>\n')
        f.write(rough)
    return nfo_path


def download_images(movie_dir, avid, info):
    """下载封面/背景图，返回 (fanart_path, poster_path) 或 (None, None)。"""
    fanart_path = os.path.join(movie_dir, f"{avid}-fanart.jpg")
    poster_path = os.path.join(movie_dir, f"{avid}-poster.jpg")
    # 背景图优先用高清封面，否则普通封面
    cover_url = info.big_cover or info.cover
    try:
        download(cover_url, fanart_path)
    except Exception as e:
        logger.warning(f'{avid} 下载背景图失败: {e!r}')
        return None, None
    # 海报：与背景图相同（不启用 AI 裁剪，保持简单）
    try:
        shutil.copyfile(fanart_path, poster_path)
    except Exception:
        poster_path = fanart_path
    return fanart_path, poster_path


def process_avid(avid, data_src, video_path, crawlers, force):
    movie_dir = os.path.dirname(video_path)
    nfo_path = os.path.join(movie_dir, f"{avid}.nfo")
    if os.path.exists(nfo_path) and not force:
        return {'avid': avid, 'status': 'skipped', 'reason': 'nfo exists'}
    info = crawl_one(avid, data_src, crawlers)
    if info is None:
        return {'avid': avid, 'status': 'failed', 'reason': 'no metadata'}
    try:
        write_nfo(movie_dir, avid, info)
        fanart, poster = download_images(movie_dir, avid, info)
        return {'avid': avid, 'status': 'ok',
                'title': info.title, 'genres': (info.genre_norm or info.genre or []),
                'fanart': os.path.basename(fanart) if fanart else None,
                'poster': os.path.basename(poster) if poster else None}
    except Exception as e:
        logger.exception(f'{avid} 写盘失败')
        return {'avid': avid, 'status': 'failed', 'reason': f'write: {e!r}'}


def main():
    # 恢复真实命令行参数（导入 JavSP 期间曾被替换为无害值）
    sys.argv = _ORIG_ARGV
    ap = argparse.ArgumentParser(description='JavSP bridge for JAV MovieManager')
    ap.add_argument('--dir', help='扫描目录')
    ap.add_argument('--dvdid', help='只刮削指定番号（仍需给定 --dir 以定位落盘目录）')
    ap.add_argument('--proxy', help='代理 host:port 或纯端口（默认 127.0.0.1）')
    ap.add_argument('--crawlers', help='逗号分隔的抓取器列表；缺省用配置')
    ap.add_argument('--force', action='store_true', help='覆盖已存在的 nfo')
    args = ap.parse_args()

    # 代理：优先命令行，其次已由调用方注入的环境变量 JAVSP_NETWORK_PROXY_SERVER
    proxy = parse_proxy_arg(args.proxy)
    if proxy:
        os.environ['JAVSP_NETWORK_PROXY_SERVER'] = proxy

    cfg = Cfg()
    if args.crawlers:
        lst = [c.strip() for c in args.crawlers.split(',') if c.strip()]
        crawlers = {'normal': lst, 'fc2': lst, 'cid': lst}
    else:
        crawlers = {
            'normal': [c.value for c in cfg.crawler.selection.normal],
            'fc2': [c.value for c in cfg.crawler.selection.fc2],
            'cid': [c.value for c in cfg.crawler.selection.cid],
        }

    results = []
    if args.dvdid:
        if not args.dir:
            print(json.dumps({'error': '--dir required with --dvdid'}))
            return
        data_src = guess_av_type(args.dvdid)
        sel = crawlers.get(data_src, crawlers['normal'])
        res = process_avid(args.dvdid, data_src,
                           os.path.join(args.dir, args.dvdid), sel, args.force)
        results.append(res)
    else:
        if not args.dir:
            print(json.dumps({'error': '--dir required'}))
            return
        movies = scan_videos(args.dir)
        sel_cache = {}
        for avid, (data_src, vpath) in sorted(movies.items()):
            sel = sel_cache.get(data_src)
            if sel is None:
                sel = crawlers.get(data_src, crawlers['normal'])
                sel_cache[data_src] = sel
            results.append(process_avid(avid, data_src, vpath, sel, args.force))

    summary = {
        'total': len(results),
        'ok': sum(1 for r in results if r['status'] == 'ok'),
        'skipped': sum(1 for r in results if r['status'] == 'skipped'),
        'failed': sum(1 for r in results if r['status'] == 'failed'),
        'results': results,
    }
    print('***BRIDGE_RESULT*** ' + json.dumps(summary, ensure_ascii=False))


if __name__ == '__main__':
    main()
