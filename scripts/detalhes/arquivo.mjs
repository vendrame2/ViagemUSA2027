// Leitura de um JSON vindo de fora (rodada colada de uma IA, consolidado): tira o BOM que editores do
// Windows põem no começo e troca o erro críptico do JSON.parse por um que diz qual arquivo falhou.
export function lerJson(texto, nome = 'arquivo') {
  try {
    return JSON.parse(String(texto).replace(/^﻿/, ''))
  } catch (e) {
    throw new Error(`${nome} não é um JSON válido (${e.message}). Salve só o bloco JSON da resposta.`)
  }
}
