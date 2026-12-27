-- Solo su una copia SQLite offline. Conserva tutte le righe.
BEGIN IMMEDIATE;
ALTER TABLE sospesa_l2_ricevute RENAME TO l2_ricevute;
ALTER TABLE sospesa_l2_sessioni RENAME TO l2_sessioni;
ALTER TABLE sospesa_l2_tavoli RENAME TO l2_tavoli;
ALTER TABLE sospesa_l2_eventi RENAME TO l2_eventi;
ALTER TABLE sospesa_l2_pronostici RENAME TO l2_pronostici;
COMMIT;
