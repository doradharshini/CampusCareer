-- Documents the career Q&A answers from (placement policy, FAQs ...).
CREATE TABLE knowledge_documents (
  id         BIGSERIAL PRIMARY KEY,
  title      VARCHAR(200) NOT NULL,
  source     VARCHAR(255),
  content    TEXT         NOT NULL,
  created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Each document is cut into small chunks. Each chunk gets an embedding: a list of numbers
-- that describes its meaning, so "similar meaning" becomes "nearby numbers".
-- Stored as REAL[] and compared in Java for now (small data). With the pgvector extension
-- this column would become vector(384) with an HNSW index; the rest of the design stays the same.
CREATE TABLE knowledge_chunks (
  id          BIGSERIAL PRIMARY KEY,
  document_id BIGINT NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  chunk_index INT    NOT NULL,
  content     TEXT   NOT NULL,
  embedding   REAL[],               -- null until indexed
  CONSTRAINT uq_chunk_position UNIQUE (document_id, chunk_index)
);
