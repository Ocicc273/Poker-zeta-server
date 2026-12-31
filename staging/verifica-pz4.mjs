// Controllo della build dedicata di collaudo. Nessun caricamento dei moduli di gioco su altri servizi.
if (process.env.RENDER_SERVICE_NAME==='pz7-sala-prova-709c') {
 const {execFileSync}=await import('node:child_process')
 execFileSync(process.execPath,['--import','tsx','src/odds/test-prova.ts'],{stdio:'inherit',env:{PATH:process.env.PATH}})
 execFileSync(process.execPath,['--import','tsx','src/vault/test-prova.ts'],{stdio:'inherit',env:{PATH:process.env.PATH}})
}
