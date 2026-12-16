"""Проверка публикации. Из корня репозитория выполните python verify.py (Python 3.10+)."""
from pathlib import Path
from urllib.parse import unquote
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import csv
import json
import re

root = Path(__file__).resolve().parent

def rows(name):
    with (root / name).open(encoding="utf-8-sig", newline="") as file:
        return [row for row in csv.reader(file, delimiter=";") if row][1:]

def data(name):
    return json.loads((root / name).read_text(encoding="utf-8-sig"))

def check(value, label):
    if not value:
        raise ValueError(label)

def verify_links():
    links = 0
    for file in root.rglob("*.md"):
        for dest in re.findall(r"\]\(([^)]+)\)", file.read_text(encoding="utf8")):
            if dest.startswith("https://"):
                continue
            target = (file.parent / unquote(dest)).resolve()
            check(target.is_relative_to(root) and target.exists(), (file, dest))
            links += 1
    print(f"Локальных ссылок проверено: {links}")
    urls = rows("qr/links.csv")
    check(len(urls) == 13, "13 ссылок")
    for n, row in enumerate(urls, 1):
        num = f"{n:02}"
        check(row[0] == num and row[2] == "https://github.com/sychikoff/dni-nauki-sychikoff/tree/main/" + num, num)
        check(row[1] in (root / num / "README.md").read_text("utf8"), num)
        for ext in ["png", "svg"]:
            check((root / "qr" / (num+"."+ext)).stat().st_size > 1000, (num, ext))

def verify_files():
    for f in root.rglob("*"):
        if ".git" in f.parts or not f.is_file():
            continue
        if f.suffix in {".docm", ".docx", ".xlsx", ".vsdx", ".zip"}:
            with ZipFile(f) as archive:
                check(archive.testzip() is None, f)
                if f.suffix != ".zip":
                    ET.fromstring(archive.read("[Content_Types].xml"))
        if f.suffix in {".bpmn", ".archimate", ".xml", ".svg"}:
            ET.parse(f)
        if f.suffix == ".pdf":
            check(f.read_bytes().startswith(b"%PDF"), f)
    check(len(list((root/"05/bs").glob("*.vsdx"))) == len(rows("05/sheets.csv")) == 13, "Листы БС")
    check(len(rows("05/mapping.csv")) == len(rows("05/operations.csv")) == 42, "Блоки")
    check(len(rows("05/routes.csv")) == 9, "Маршруты")
    check(len(rows("05/history/bpmn/stress/Прогоны.csv")) == 3000, "Исторические опыты")
    check(len(rows("05/history/otk/form/Проверки формы.csv")) == 10, "Форма ОТК")
    views = [e for e in ET.parse(root / "07/architecture/psv.archimate").iter()
             if "archimate:ArchimateDiagramModel" in e.attrib.values()]
    check(len(views) == 3, "Три вида Archi")
    checks = data("13/checks.json")
    check(len(checks) == 8 and all(c["pass"] and c["expected"] == c["actual"] for c in checks), "Проверки WMS")

def verify_comparison():
    problems = rows("04/problems.csv")
    codes = {f"A{i}" for i in [1, 2, 3, 6, 11, 12, 13, 14, 16, 17, 18, 20, 21, 22, 23]}
    check(len(problems) == 17 and {r[1] for r in problems} == codes | {"Цикл", "Завершение"}, "17 недостатков")

    def number(text):
        return float(text.replace(",", "."))

    actual = rows("06/bs/resources.csv")
    comparison = rows("06/utilization.csv")
    check(len(actual) == len(comparison) == 5, "Пять ресурсов")
    for r in comparison:
        name, count, operations, duration, busy, available, percent, used, total, target, _ = r
        check(int(busy) == int(operations) * int(duration), name)
        check(int(available) == int(count) * 86400, name)
        check(abs(100 * int(busy) / int(available) - number(percent)) < 1e-6, name)
        source, = [x for x in actual if name in x[0]]
        check([count, total, used, target] == source[1:5], name)
        check(abs(100 * number(used) / number(total) - number(target)) < 1e-6, name)

def verify_values():
    main = data("06/bs/result.json")
    check(main["engine"] == "bs" and (main["started"], main["finished"], main["duration"]) == (649, 647, 2100), "Результат")
    check(sum(i["count"] for i in main["tasks"] if "Проверить качество" in i["name"]) == 3240, "ОТК")
    check(len(rows("06/bs/operations.csv")) == 37 and len(rows("06/bs/resources.csv")) == 5, "Ресурсы")
    check(len(rows("03/plan-320.csv")) == 64, "Поток")
    check(rows("06/periods.csv")[0][3] == "2027-01-11 03:08:09", "Остановка")
    check(rows("06/trace.csv")[-1][1].endswith("0:35:00"), "Трасса")
    with ZipFile(root/"06/bs/report.docm") as file:
        doc = ET.fromstring(file.read("word/document.xml"))
        text = "".join(doc.itertext())
        check(all(s in text for s in ["ПСВ", "35:00", "647"]), "Отчёт Word")
        check(any(p.startswith("word/media/") for p in file.namelist()), "Иллюстрации Word")
    stand = data("06/stand/study.json")
    matrix = {(r["load"],r["stage"]):r["mean"] for r in stand}
    check(len(matrix) == len(stand) == 42 and matrix[320,"AS-IS"] == "55:54" and matrix[320,"Полный"] == "35:00", "Стенд")
    model = data("12/max.json")
    compare = data("11/economics.json")
    for n in (5,10):
        yr = model["years"][n]
        pv = sum(r["cf"] / 1.2591**r["t"] for r in model["years"][:n+1])
        check(abs(pv - yr["cum"]) < 1e-6, n)
        check(abs(yr["cum"] - yr["etapv"] - compare["all"][n-1]["one"]) < 1e-6, n)
    check(abs(sum(model["by"]) - model["bfull"]) < 1e-8, "Выгоды")
    print("Проверены документы, схемы, показатели имитации, тесты и NPV.")

if __name__ == "__main__":
    verify_links()
    verify_files()
    verify_comparison()
    verify_values()
