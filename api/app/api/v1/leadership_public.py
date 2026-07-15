from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.services.leadership import get_leadership, get_public_person

router = APIRouter(prefix="/public/leadership", tags=["public-leadership"])


@router.get("")
async def leadership(db: AsyncSession = Depends(get_db)):
    return await get_leadership(db)


@router.get("/{username}")
async def person(username: str, db: AsyncSession = Depends(get_db)):
    p = await get_public_person(db, username)
    if p is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p
