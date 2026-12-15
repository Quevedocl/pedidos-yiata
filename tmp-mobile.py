from playwright.sync_api import sync_playwright

BASE = "https://8328-iln6w8lcdam43mrr4jpp6-9e096266.us5.manus.computer"
OUT = "/home/ubuntu/mobile"


def launch(p):
    for opts in ({}, {"executable_path": "/usr/bin/chromium"}):
        try:
            return p.chromium.launch(**opts)
        except Exception:
            continue
    raise RuntimeError("no chromium")


def login(page, persona):
    res = page.request.post(
        f"{BASE}/api/trpc/auth.demoLogin",
        data={"json": {"persona": persona}},
        headers={"content-type": "application/json"},
    )
    assert res.ok, res.text()


with sync_playwright() as p:
    browser = launch(p)
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

    for persona, path, name in [
        ("cliente", "/", "home"),
        ("cliente", "/pedidos", "pedidos"),
        ("negocio", "/negocio", "negocio"),
        ("repartidor", "/repartidor", "repartidor"),
        ("admin", "/admin", "admin"),
        ("admin", "/admin/finanzas", "admin-finanzas"),
    ]:
        login(page, persona)
        page.goto(f"{BASE}{path}", wait_until="networkidle")
        page.wait_for_timeout(1200)
        page.screenshot(path=f"{OUT}/{name}.png", full_page=False)
        print("ok", name, page.title())

    print("errores:", errors[:10])
    browser.close()
