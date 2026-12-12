"""Client identification and the shared slowapi limiter."""

from fastapi import Request
from slowapi import Limiter

from app.config import settings


def client_ip(request: Request) -> str:
    """Return the client IP used for rate limiting and the privacy-preserving IP hash.

    Behind a reverse proxy every request arrives from the proxy's address, which would put all
    visitors in one rate-limit bucket. When ``TRUST_PROXY_HEADERS`` is enabled we read
    ``X-Forwarded-For`` and take its LAST entry: that is the address our own trusted proxy
    appended, whereas earlier entries can be forged by the client. Only enable this when the app
    is reachable exclusively through that proxy.
    """
    if settings.TRUST_PROXY_HEADERS:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            last = forwarded.split(",")[-1].strip()
            if last:
                return last
    return request.client.host if request.client else "unknown"


limiter = Limiter(key_func=client_ip)
