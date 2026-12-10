from pathlib import Path


def test_sample_cross_reference_survives_checkout():
    """The bundled worksheet uses a classic PDF cross-reference table."""
    data = (Path(__file__).parents[2] / "assets/sample/decimals.pdf").read_bytes()
    offset = int(data.rsplit(b"startxref", 1)[1].split()[0])
    assert data[offset:].startswith(b"xref"), "Check Git line-ending conversion on the PDF"
