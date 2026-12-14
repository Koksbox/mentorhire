"""Сборка docx из srs.md. Картинки рядом с markdown уже должны быть png."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent
MD = ROOT / "srs.md"
OUT = ROOT.parent / "Этап1_Требования_и_проектирование_MentorHire.docx"


def set_run_font(run, size=12, bold=False):
    run.bold = bold
    run.font.name = "Times New Roman"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor(0x1A, 0x1A, 0x1A)


def add_text(paragraph, text, size=12, bold=False):
    parts = []
    buf = ""
    i = 0
    while i < len(text):
        if text.startswith("**", i):
            if buf:
                parts.append((buf, False))
                buf = ""
            end = text.find("**", i + 2)
            if end == -1:
                buf += text[i:]
                break
            parts.append((text[i + 2 : end], True))
            i = end + 2
        else:
            buf += text[i]
            i += 1
    if buf:
        parts.append((buf, False))
    for chunk, is_bold in parts:
        run = paragraph.add_run(chunk)
        set_run_font(run, size=size, bold=bold or is_bold)


def add_paragraph(doc, text, size=12, center=False, space_after=8, indent=False):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.line_spacing = 1.15
    if center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif indent:
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.first_line_indent = Cm(1.25)
    add_text(p, text, size=size)
    return p


def add_page_number(paragraph):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(instr)
    run._r.append(end)
    set_run_font(run, size=12)


def add_table(doc, rows):
    header, body = rows[0], rows[1:]
    table = doc.add_table(rows=1 + len(body), cols=len(header))
    table.style = "Table Grid"
    for i, cell in enumerate(header):
        table.rows[0].cells[i].text = ""
        p = table.rows[0].cells[i].paragraphs[0]
        add_text(p, cell, size=10, bold=True)
    for r, row in enumerate(body, start=1):
        for c, cell in enumerate(row):
            table.rows[r].cells[c].text = ""
            p = table.rows[r].cells[c].paragraphs[0]
            add_text(p, cell, size=10)
    doc.add_paragraph()


def parse_table(lines):
    rows = []
    for line in lines:
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if all(set(c) <= set("-: ") for c in cells):
            continue
        rows.append(cells)
    return rows


def build():
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)
    section.left_margin = Cm(2)
    section.right_margin = Cm(1.5)
    section.different_first_page_header_footer = False
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_page_number(footer)
    style = doc.styles["Normal"]
    style.font.name = "Times New Roman"
    style.font.size = Pt(12)
    style._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")

    lines = MD.read_text(encoding="utf-8").splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("#"):
            level = len(line) - len(line.lstrip("#"))
            text = line[level:].strip()
            heading = doc.add_heading(text, level=min(level, 3))
            heading.paragraph_format.first_line_indent = Cm(0)
            heading.paragraph_format.space_before = Pt(12)
            heading.paragraph_format.space_after = Pt(6)
            for run in heading.runs:
                set_run_font(run, size={1: 16, 2: 14, 3: 13}.get(level, 12), bold=True)
                run.font.color.rgb = RGBColor(0, 0, 0)
            i += 1
            continue
        if line.startswith("![") and "](" in line:
            caption = line[2 : line.find("]")]
            path = line[line.find("(") + 1 : line.rfind(")")]
            image = (MD.parent / path).resolve()
            if image.exists():
                doc.add_picture(str(image), width=Cm(16))
                last = doc.paragraphs[-1]
                last.alignment = WD_ALIGN_PARAGRAPH.CENTER
                cap = doc.add_paragraph()
                cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
                add_text(cap, caption, size=10)
            else:
                add_paragraph(doc, f"[Рисунок не собран: {path}]")
            i += 1
            continue
        if line.startswith("|"):
            block = []
            while i < len(lines) and lines[i].startswith("|"):
                block.append(lines[i])
                i += 1
            add_table(doc, parse_table(block))
            continue
        if line.startswith("- "):
            while i < len(lines) and lines[i].startswith("- "):
                p = doc.add_paragraph(style="List Bullet")
                p.paragraph_format.space_after = Pt(2)
                p.paragraph_format.line_spacing = 1.15
                add_text(p, lines[i][2:].strip(), size=12)
                i += 1
            continue
        buf = [line.strip()]
        i += 1
        while i < len(lines) and lines[i].strip() and not lines[i].startswith(("#", "|", "-", "!")):
            buf.append(lines[i].strip())
            i += 1
        add_paragraph(doc, " ".join(buf))

    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    build()
