# api/auth.py

from datetime import datetime, timedelta
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext

# ─── Config ───────────────────────────────────────────────────────────────────

SECRET_KEY         = "zea-maize-2026-drone-ai-x9k2p7m4"
ALGORITHM          = "HS256"
TOKEN_EXPIRE_HOURS = 8

# ─── Password Hashing ─────────────────────────────────────────────────────────

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ─── Hardcoded Users ──────────────────────────────────────────────────────────
# Raw passwords:
#   admin@zeascope.ai    → zeascope2026
#   operator@zeascope.ai → operator2026
#   viewer@zeascope.ai   → viewer2026

USERS = {
    "admin@zeascope.ai": {
        "name":     "System Admin",
        "role":     "admin",
        "password": pwd_context.hash("zeascope2026"[:72]),
    },
    "operator@zeascope.ai": {
        "name":     "Field Operator",
        "role":     "operator",
        "password": pwd_context.hash("operator2026"[:72]),
    },
    "viewer@zeascope.ai": {
        "name":     "Supervisor",
        "role":     "viewer",
        "password": pwd_context.hash("viewer2026"[:72]),
    },
}

# ─── OAuth2 Scheme ────────────────────────────────────────────────────────────

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

# ─── Token Creation ───────────────────────────────────────────────────────────

def create_token(email: str, role: str, name: str) -> str:
    payload = {
        "sub":  email,
        "role": role,
        "name": name,
        "exp":  datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

# ─── Token Verification ───────────────────────────────────────────────────────

def verify_token(token: str = Depends(oauth2_scheme)) -> dict:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        role:  str = payload.get("role")
        name:  str = payload.get("name")
        if email is None or role is None:
            raise credentials_exception
        return {"email": email, "role": role, "name": name}
    except JWTError:
        raise credentials_exception

def verify_token_string(token: str):
    """
    Viewing the image url.
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        role:  str = payload.get("role")
        name:  str = payload.get("name")
        if email is None or role is None:
            return None
        return {"email": email, "role": role, "name": name}
    except JWTError:
        return None
# ─── Role Guard ───────────────────────────────────────────────────────────────

def require_operator(user: dict = Depends(verify_token)) -> dict:
    if user["role"] not in ("admin", "operator"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions — operator role required",
        )
    return user

# ─── Login Logic ──────────────────────────────────────────────────────────────

def authenticate_user(email: str, password: str) -> dict | None:
    user = USERS.get(email)
    if not user:
        return None
    if not pwd_context.verify(password, user["password"]):
        return None
    return user
