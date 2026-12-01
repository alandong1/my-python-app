"""做饭：家常菜谱小工具，按手头食材找菜谱。纯前端，不需要登录，收藏只保存在本机。"""
from app.registry import Project

from . import server

PROJECT = Project(
    slug="cooking",
    name="做饭",
    description="家常菜谱：搜索菜名或食材，勾选手头有的食材，看看今天能做什么。",
    icon="🍳",
    category="工具",
    status="测试中",
    requires_login=False,
    router=server.router,
    static_dir=server.STATIC,
)
