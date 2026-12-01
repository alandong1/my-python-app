"""做饭的服务器部分：只返回页面。菜谱数据和搜索逻辑都在浏览器里（static/recipes.json、static/app.js）。

挂载在 /apps/cooking/ 下（见 projects/cooking/__init__.py）。
"""
from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter

from app.pages import html_page

router = APIRouter()
STATIC = Path(__file__).resolve().parent / "static"


@router.get("/")
def index():
    return html_page(STATIC / "index.html")
