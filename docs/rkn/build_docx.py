"""Сборка docx из markdown-черновиков папки docs/rkn."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_LINE_SPACING
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent
FILES = [
    "01_Politika_obrabotki_personalnyh_dannyh.md",
    "02_Soglasie_na_obrabotku_pdn.md",
    "03_Polzovatelskoe_soglashenie.md",
    "04_Uvedomlenie_v_Roskomnadzor.md",
    "05_Prikaz_o_naznachenii_otvetstvennogo.md",
]


def add_runs(paragraph, text):
    parts = text.split("**")
    for index, part in enumerate(parts):
        if not part:
            continue
        run = paragraph.add_run(part)
        run.bold = index % 2 == 1
        run.font.name = "Times New Roman"
        run.font.size = Pt(12)
        run.font.color.rgb = RGBColor(0, 0, 0)


def build(path: Path):
    document = Document()
    for section in document.sections:
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(1.5)
    style = document.styles["Normal"]
    style.font.name = "Times New Roman"
    style.font.size = Pt(12)
    style.font.color.rgb = RGBColor(0, 0, 0)

    lines = path.read_text(encoding="utf-8").splitlines()
    index = 0
    while index < len(lines):
        line = lines[index].rstrip()
        if not line:
            index += 1
            continue
        if line.startswith("# "):
            paragraph = document.add_heading(line[2:].strip(), level=1)
        elif line.startswith("## "):
            paragraph = document.add_heading(line[3:].strip(), level=2)
        elif line.startswith("- "):
            items = []
            while index < len(lines) and lines[index].startswith("- "):
                items.append(lines[index][2:].strip())
                index += 1
            for item in items:
                paragraph = document.add_paragraph(style="List Bullet")
                add_runs(paragraph, item)
                paragraph.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
                paragraph.paragraph_format.line_spacing = 1.15
            continue
        else:
            paragraph = document.add_paragraph()
            add_runs(paragraph, line)
        for run in paragraph.runs:
            run.font.color.rgb = RGBColor(0, 0, 0)
            run.font.name = "Times New Roman"
        paragraph.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
        paragraph.paragraph_format.line_spacing = 1.15
        paragraph.paragraph_format.space_after = Pt(6)
        index += 1

    out = path.with_suffix(".docx")
    document.save(out)
    print(out.name)


if __name__ == "__main__":
    for name in FILES:
        build(ROOT / name)
