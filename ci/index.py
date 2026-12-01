"""Stage the expected Turris Omnia IPKs and generate an opkg repository."""
import gzip
import hashlib
import shutil
import sys
import tarfile
from email.parser import Parser
from pathlib import Path

ARCH = "arm_cortex-a9_vfpv3-d16"
EXPECTED = {
    "mediawrt", "pauseproxy", "tbot-wrt", "tbot-wrt-admin", "luci-app-tbot-wrt",
    "python3-looseversion", "python3-salt", "salt-minion", "minion-opkg",
    "minion-uci", "minion-service", "minion-openwrt",
}


def control(ipk):
    with tarfile.open(ipk, "r:gz") as outer:
        with tarfile.open(fileobj=outer.extractfile("./control.tar.gz"), mode="r:gz") as inner:
            return inner.extractfile("./control").read().decode().strip()


def stage(source, site):
    records = []
    packages = {}
    for ipk in sorted(source.glob("*.ipk")):
        record = control(ipk)
        metadata = Parser().parsestr(record)
        name = metadata["Package"]
        if metadata["Architecture"] not in {"all", ARCH} or name in packages:
            raise ValueError(f"Unexpected architecture or duplicate package: {ipk}")
        expected_file = f"{name}_{metadata['Version']}_{metadata['Architecture']}.ipk"
        if ipk.name != expected_file:
            raise ValueError(f"Expected {expected_file}, got {ipk.name}")
        packages[name] = ipk
        digest = hashlib.sha256(ipk.read_bytes()).hexdigest()
        records.append(f"{record}\nFilename: {ipk.name}\nSize: {ipk.stat().st_size}\n"
                       f"SHA256sum: {digest}\nSHA256Sum: {digest}\n\n")
    if packages.keys() != EXPECTED:
        raise ValueError(f"Missing: {EXPECTED - packages.keys()}, unexpected: {packages.keys() - EXPECTED}")
    feed = site / "turrisos" / "9.1.1" / "omnia"
    feed.mkdir(parents=True, exist_ok=False)
    for ipk in packages.values():
        shutil.copyfile(ipk, feed / ipk.name)
    index = "".join(records).encode()
    (feed / "Packages").write_bytes(index)
    (feed / "Packages.gz").write_bytes(gzip.compress(index, mtime=0))


if __name__ == "__main__":
    stage(Path(sys.argv[1]), Path(sys.argv[2]))
