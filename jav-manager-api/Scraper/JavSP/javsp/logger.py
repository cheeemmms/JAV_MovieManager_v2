"""日志配置：DEBUG级别的日志写入JavSP.log，INFO及以上的日志输出到终端"""
import os
import re
import sys
import getpass
import logging


from javsp.lib import re_escape


__all__ = ['init_logging', 'rel_path_from_exe']


def rel_path_from_exe(path: str) -> str:
    """将一个相对于exe文件的路径转换为绝对路径"""
    if getattr(sys, 'frozen', False):
        # 打包后相对于exe定位
        rel_start = os.path.split(sys.executable)[0]
    else:
        # 从源码运行时相对于项目根目录定位
        rel_start = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.abspath(os.path.join(rel_start, path))


def log_filter(record):
    """只接受JavSP自身的日志，排除所依赖的库的日志"""
    rname = record.name
    return rname in ('main', '__main__') or rname.startswith('javsp.')


class ColoredFormatter(logging.Formatter):
    """为不同level的日志着色"""
    NO_STYLE = '\033[0m'
    COLOR_MAP = {
        logging.DEBUG:    '\033[1;30m',  # grey
        logging.WARNING:  '\033[1;33m',  # light yellow
        logging.ERROR:    '\033[1;31m',  # light red
        logging.CRITICAL: '\033[0;31m',  # red
    }

    def __init__(self, fmt='%(levelname)-8s:%(message)s',
                 datefmt='%Y-%m-%d %H:%M:%S', style='%', validate=True) -> None:
        super().__init__(fmt=fmt, datefmt=datefmt, style=style, validate=validate)

    def format(self, record):
        # 清除exc_info异常信息，保持终端输出的整洁
        record.exc_info = None
        record.exc_text = None
        raw = super().format(record)
        color = self.COLOR_MAP.get(record.levelno, self.NO_STYLE)
        return color + raw + self.NO_STYLE


class DetailedFormatter(logging.Formatter):
    """日志文件使用的格式化器，会匿名化用户名，并把异常的额外参数一并记录下来"""
    def __init__(self, fmt='%(asctime)s %(name)s:%(lineno)d %(levelname)s: %(message)s',
                 datefmt='%Y-%m-%d %H:%M:%S', *args) -> None:
        super().__init__(fmt, datefmt, *args)
        username = getpass.getuser()
        self.anonymize = re.compile(r'([\\/]*)' + re_escape(username) + r'([\\/]*)', flags=re.I)

    def format(self, record):
        raw = super().format(record)
        return self.anonymize.sub(r'\1javsp\2', raw)

    def formatException(self, ei):
        s = super().formatException(ei)
        # ei[1] 是异常的实例，从中提取除了异常的message外的其他参数
        if len(ei[1].args) > 1:
            args = ei[1].args[1:]
            s += "\nArguments: \n  " + str(args).strip('(),')
        return s


def init_logging():
    """初始化日志，重复调用时不会重复添加handler"""
    root_logger = logging.getLogger()
    if getattr(root_logger, '_javsp_configured', False):
        return
    setattr(root_logger, '_javsp_configured', True)
    root_logger.setLevel(logging.DEBUG)

    # 添加到root的filter无法对root的子logger生效（真是反直觉的设计），因此将filter添加到每一个handler
    try:
        file_handler = logging.FileHandler(
            filename=rel_path_from_exe('JavSP.log'), mode='a', encoding='utf-8')
        file_handler.setLevel(logging.DEBUG)
        file_handler.addFilter(log_filter)
        file_handler.setFormatter(DetailedFormatter())
        root_logger.addHandler(file_handler)
    except OSError as e:
        logging.getLogger('main').warning(f"无法创建日志文件JavSP.log: {e!r}")

    stream_handler = logging.StreamHandler()
    stream_handler.setLevel(logging.INFO)
    stream_handler.addFilter(log_filter)
    stream_handler.setFormatter(ColoredFormatter(fmt='%(message)s'))
    root_logger.addHandler(stream_handler)

    try:
        filemove_logger = logging.getLogger('filemove')
        filemove_handler = logging.FileHandler(
            filename=rel_path_from_exe('FileMove.log'), mode='a', encoding='utf-8')
        filemove_handler.addFilter(lambda r: r.name == 'filemove')
        filemove_handler.setFormatter(logging.Formatter(
            fmt='%(asctime)s\t%(message)s', datefmt='%Y-%m-%d %H:%M:%S'))
        filemove_logger.addHandler(filemove_handler)
    except OSError as e:
        logging.getLogger('main').warning(f"无法创建日志文件FileMove.log: {e!r}")
