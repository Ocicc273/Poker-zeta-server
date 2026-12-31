-- Solo su una copia SQLite offline. Conserva tutte le righe.
BEGIN IMMEDIATE;
ALTER TABLE l2_ricevute RENAME TO sospesa_l2_ricevute;
ALTER TABLE l2_sessioni RENAME TO sospesa_l2_sessioni;
ALTER TABLE l2_tavoli RENAME TO sospesa_l2_tavoli;
ALTER TABLE l2_eventi RENAME TO sospesa_l2_eventi;
ALTER TABLE l2_pronostici RENAME TO sospesa_l2_pronostici;
COMMIT;
