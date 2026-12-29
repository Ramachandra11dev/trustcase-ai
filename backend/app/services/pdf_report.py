"""PDF report generator using ReportLab with embedded screenshot evidence."""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.config import REPORTS_DIR, SCREENSHOTS_DIR


def _resolve_screenshot_file(url_path: str | None) -> Path | None:
    if not url_path:
        return None
    filename = Path(url_path).name
    candidate = SCREENSHOTS_DIR / filename
    return candidate if candidate.exists() and candidate.is_file() else None


def generate_pdf_report(report_data: dict) -> Path:
    """Render a professional structured QA report PDF and return its file path."""
    run_id = report_data["run_id"]
    out_path = REPORTS_DIR / f"trustcase_report_run_{run_id}.pdf"

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=A4,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TitleStyle",
        parent=styles["Heading1"],
        fontSize=22,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "SubtitleStyle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#475569"),
        spaceAfter=14,
    )
    section_style = ParagraphStyle(
        "SectionStyle",
        parent=styles["Heading2"],
        fontSize=14,
        textColor=colors.HexColor("#1e3a8a"),
        spaceBefore=16,
        spaceAfter=8,
    )
    body_style = ParagraphStyle(
        "BodyStyle",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#1e293b"),
        leading=13,
    )
    small_style = ParagraphStyle(
        "SmallStyle",
        parent=styles["Normal"],
        fontSize=8.5,
        textColor=colors.HexColor("#475569"),
        leading=11,
    )

    story = []
    story.append(Paragraph("TRUSTCASE AI — Autonomous QA Test Report", title_style))
    story.append(
        Paragraph(
            f"Project: <b>{report_data['project_name']}</b> &nbsp;|&nbsp; "
            f"URL: {report_data['project_url']} &nbsp;|&nbsp; "
            f"Run #{run_id} &nbsp;|&nbsp; Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
            subtitle_style,
        )
    )
    story.append(
        Paragraph(
            f"AI Planner: <b>{report_data.get('ai_provider_used', 'mock')}</b> "
            f"({report_data.get('ai_model_used', 'n/a')}) &nbsp;|&nbsp; "
            f"Duration: <b>{report_data.get('duration_seconds', 0):.2f}s</b>",
            small_style,
        )
    )
    story.append(Spacer(1, 10))

    # Summary KPIs
    s = report_data["summary"]
    kpi_table = Table(
        [
            ["Total Cases", "Passed", "Failed", "Skipped", "Needs Review", "Auto Error", "Bugs"],
            [
                str(s["total_tests"]),
                str(s["passed"]),
                str(s["failed"]),
                str(s["skipped"]),
                str(s.get("needs_review", 0)),
                str(s.get("automation_errors", 0)),
                str(s["total_bugs"]),
            ],
        ],
        colWidths=[0.95 * inch] * 7,
    )
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#f1f5f9")),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 1), (-1, 1), 13),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(kpi_table)

    # Bugs by severity
    story.append(Paragraph("Bugs by Severity", section_style))
    sev = report_data.get("bugs_by_severity", {})
    sev_table = Table(
        [
            ["Critical", "High", "Medium", "Low"],
            [str(sev.get("Critical", 0)), str(sev.get("High", 0)), str(sev.get("Medium", 0)), str(sev.get("Low", 0))],
        ],
        colWidths=[1.65 * inch] * 4,
    )
    sev_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(sev_table)

    # Test Results Table
    story.append(Paragraph("Test Execution Summary", section_style))
    res_rows = [["Code", "Test Case", "Category", "Status", "Duration"]]
    for item in report_data.get("results", []):
        res_rows.append(
            [
                item.get("test_code", ""),
                Paragraph(item.get("test_title", "")[:70], small_style),
                item.get("category", ""),
                item.get("status", ""),
                f"{item.get('duration_ms', 0)} ms",
            ]
        )
    res_table = Table(res_rows, colWidths=[0.7 * inch, 2.9 * inch, 1.3 * inch, 1.1 * inch, 0.8 * inch])
    res_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(res_table)

    # Bug Details
    bugs = report_data.get("bugs", [])
    story.append(Paragraph(f"Detected Bugs ({len(bugs)})", section_style))
    if not bugs:
        story.append(Paragraph("No confirmed application bugs were detected in this test run.", body_style))
    else:
        for bug in bugs:
            story.append(
                Paragraph(
                    f"<b>{bug['bug_code']} — {bug['title']}</b> "
                    f"[{bug['severity']} | {bug['status']}]",
                    body_style,
                )
            )
            story.append(Paragraph(f"<b>Affected Page:</b> {bug['affected_page']}", small_style))
            story.append(Paragraph(f"<b>Expected:</b> {bug['expected_behaviour']}", small_style))
            story.append(Paragraph(f"<b>Actual:</b> {bug['actual_behaviour']}", small_style))
            if bug.get("steps_to_reproduce"):
                steps_txt = " &rarr; ".join(str(st) for st in bug["steps_to_reproduce"])
                story.append(Paragraph(f"<b>Steps:</b> {steps_txt}", small_style))

            shot = _resolve_screenshot_file(bug.get("screenshot_path"))
            if shot:
                story.append(Spacer(1, 5))
                try:
                    img = RLImage(str(shot), width=4.8 * inch, height=3.0 * inch)
                    story.append(img)
                except Exception:  # noqa: BLE001
                    pass
            story.append(Spacer(1, 12))

    doc.build(story)
    return out_path
