"""Request/response shapes. Python uses snake_case names; the JSON on the wire is camelCase (like the Java side)."""

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    # alias_generator: full_name <-> "fullName" in JSON. populate_by_name: Python code may still use full_name=...
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# ---------- resume ----------
class ResumeParseRequest(CamelModel):
    text: str = Field(min_length=30, max_length=30_000)


class Education(CamelModel):
    institution: str | None = None
    degree: str | None = None
    year: str | None = None


class Experience(CamelModel):
    company: str | None = None
    title: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    summary: str | None = None


class ParsedResume(CamelModel):
    full_name: str | None = None
    email: str | None = None
    phone: str | None = None
    headline: str | None = None
    summary: str | None = None
    skills: list[str] = []
    education: list[Education] = []
    experience: list[Experience] = []
    total_years_experience: float | None = None
    mode: str = "offline"


# ---------- embeddings ----------
class EmbedRequest(CamelModel):
    texts: list[str] = Field(min_length=1, max_length=512)


class EmbedResponse(CamelModel):
    vectors: list[list[float]]
    dim: int
    provider: str


# ---------- question answering ----------
class QaChunk(CamelModel):
    id: str
    title: str
    content: str = Field(max_length=10_000)


class QaRequest(CamelModel):
    question: str = Field(min_length=3, max_length=500)
    chunks: list[QaChunk] = Field(min_length=1, max_length=10)


class QaAnswer(CamelModel):
    answer: str
    cited_ids: list[str] = []
    mode: str = "offline"


# ---------- referral drafting ----------
class StudentInfo(CamelModel):
    full_name: str
    department: str | None = None
    graduation_year: int | None = None
    headline: str | None = None
    skills: list[str] = []


class AlumniInfo(CamelModel):
    full_name: str
    company: str | None = None
    job_title: str | None = None


class JobInfo(CamelModel):
    company: str
    title: str
    url: str | None = None


class ReferralDraftRequest(CamelModel):
    student: StudentInfo
    alumni: AlumniInfo
    job: JobInfo
    note: str | None = Field(default=None, max_length=500)


class DraftResult(CamelModel):
    message: str
    mode: str = "offline"


# ---------- mentor ranking (ML model) ----------
class MentorStudent(CamelModel):
    skills: list[str] = []
    department: str | None = None
    headline: str | None = None
    grad_year: int | None = None


class MentorCandidate(CamelModel):
    id: int
    skills: list[str] = []
    department: str | None = None
    job_title: str | None = None
    years_experience: float | None = None
    grad_year: int | None = None
    past_requests: int = Field(default=0, ge=0)
    past_accepted: int = Field(default=0, ge=0)
    open_requests: int = Field(default=0, ge=0)
    similarity: float = 0.0


class MentorRankRequest(CamelModel):
    student: MentorStudent
    candidates: list[MentorCandidate] = Field(max_length=500)


class RankedMentor(CamelModel):
    id: int
    score: float


class MentorRankResponse(CamelModel):
    scored_by: str
    mentors: list[RankedMentor]


# ---------- health ----------
class Health(CamelModel):
    status: str
    mode: str
    embedding_provider: str
