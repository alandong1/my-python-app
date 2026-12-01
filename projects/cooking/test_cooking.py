"""做饭：页面能打开、不需要登录、静态文件能访问，菜谱数据格式正确。"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
RECIPES = HERE / "static" / "recipes.json"
REQUIRED_KEYS = {"id", "name", "icon", "minutes", "difficulty", "ingredients", "steps"}


def load_recipes():
    return json.loads(RECIPES.read_text(encoding="utf-8"))


def test_page_opens_without_login(client):
    r = client.get("/apps/cooking/")
    assert r.status_code == 200
    assert 'id="recipe-list"' in r.text
    assert 'id="search"' in r.text
    assert "static/app.js" in r.text
    assert "static/style.css" in r.text


def test_static_files_are_served(client):
    for path in ("static/app.js", "static/style.css", "static/recipes.json"):
        assert client.get(f"/apps/cooking/{path}").status_code == 200, path


def test_store_lists_cooking_without_login(client):
    data = client.get("/api/apps").json()
    cooking = next(a for a in data["apps"] if a["slug"] == "cooking")
    assert cooking["url"] == "/apps/cooking/"
    assert cooking["requiresLogin"] is False


def test_recipes_have_required_fields():
    recipes = load_recipes()
    assert recipes, "菜谱列表不能为空"
    for r in recipes:
        missing = REQUIRED_KEYS - set(r)
        assert not missing, (r.get("id"), missing)
        assert r["ingredients"], f"{r['id']} 没有食材"
        assert r["steps"], f"{r['id']} 没有步骤"
        assert r["minutes"] > 0, r["id"]
        for ing in r["ingredients"]:
            assert ing["name"] and ing["amount"], (r["id"], ing)


def test_recipe_ids_are_unique():
    ids = [r["id"] for r in load_recipes()]
    assert len(ids) == len(set(ids)), ids


def test_pantry_staples_are_used_in_recipes():
    """app.js 里的常备调料（盐、食用油、糖）应该确实出现在菜谱里，否则这个常量就没意义。"""
    names = {i["name"] for r in load_recipes() for i in r["ingredients"]}
    for staple in ("盐", "食用油", "糖"):
        assert staple in names, staple
