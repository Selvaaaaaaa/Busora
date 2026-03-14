from typing import Optional
from pydantic import BaseModel, EmailStr

class User(BaseModel):
    id: Optional[str] = None
    email: EmailStr
    firstName: str
    lastName: str
    password: str
    role: str = "user"
    phone: Optional[str] = None
    isActive: bool = True
    