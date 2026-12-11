"""Ephemeral TLS for the isolated loopback browser test only."""

import datetime as dt
import ipaddress
import os
import runpy
import tempfile
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec

key = ec.generate_private_key(ec.SECP256R1())
name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "PaperPilot test")])
now = dt.datetime.now(dt.UTC)
cert = (
    x509.CertificateBuilder()
    .subject_name(name)
    .issuer_name(name)
    .public_key(key.public_key())
    .serial_number(x509.random_serial_number())
    .not_valid_before(now - dt.timedelta(minutes=1))
    .not_valid_after(now + dt.timedelta(hours=1))
    .add_extension(
        x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address("127.0.0.1"))]), False
    )
    .sign(key, hashes.SHA256())
)
with tempfile.TemporaryDirectory() as directory:
    pem = serialization.Encoding.PEM
    cert_path, key_path = Path(directory) / "cert.pem", Path(directory) / "key.pem"
    cert_path.write_bytes(cert.public_bytes(pem))
    key_path.write_bytes(
        key.private_bytes(pem, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    )
    port = int(os.environ.get("PAPERPILOT_TEST_PORT", "18443"))
    os.environ.update(
        PUBLIC_ORIGIN=f"https://127.0.0.1:{port}", TLS_CERT=str(cert_path), TLS_KEY=str(key_path)
    )
    runpy.run_module("service.app.main", run_name="__main__")
