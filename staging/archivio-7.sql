-- Solo sull'archivio del collaudo, tramite l'utente proprietario.
CREATE SCHEMA IF NOT EXISTS sala_prova_7;
REVOKE ALL ON SCHEMA sala_prova_7 FROM PUBLIC;
CREATE TABLE IF NOT EXISTS sala_prova_7.archivi (
  singolo boolean PRIMARY KEY DEFAULT true CHECK (singolo),
  revisione bigint NOT NULL CHECK (revisione > 0),
  identita bytea NOT NULL CHECK (octet_length(identita)=64),
  plaza bytea NOT NULL CHECK (octet_length(plaza) BETWEEN 512 AND 33554432),
  lounge bytea NOT NULL CHECK (octet_length(lounge) BETWEEN 512 AND 33554432),
  salvato timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE sala_prova_7.archivi FROM PUBLIC;
ALTER TABLE sala_prova_7.archivi ENABLE ROW LEVEL SECURITY;
