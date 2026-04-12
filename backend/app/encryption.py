from cryptography.fernet import Fernet

from .config import FERNET_KEY_PATH


def _get_or_create_key() -> bytes:
    if FERNET_KEY_PATH.exists():
        return FERNET_KEY_PATH.read_bytes()
    key = Fernet.generate_key()
    FERNET_KEY_PATH.write_bytes(key)
    return key


_fernet = Fernet(_get_or_create_key())


def encrypt(value: str) -> str:
    if not value:
        return ""
    return _fernet.encrypt(value.encode()).decode()


def decrypt(value: str) -> str:
    if not value:
        return ""
    return _fernet.decrypt(value.encode()).decode()
