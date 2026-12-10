<script setup>
import { ICONE_MARCA, NOME_MARCA } from '../lib/icones.js'

// Marcas do local (prioridade, criança, descanso, chuva, novo, 2014) como ícones;
// com comNome, cada ícone vem com o nome ao lado
defineProps({ flags: { type: Array, default: () => [] }, comNome: Boolean })
</script>

<template>
  <span class="marcas" :class="{ 'com-nome': comNome }">
    <template v-for="f in flags" :key="f">
      <span v-if="ICONE_MARCA[f]" class="marca" :title="NOME_MARCA[f]">
        <component :is="ICONE_MARCA[f]" class="ic" :aria-label="comNome ? undefined : NOME_MARCA[f]" :aria-hidden="comNome ? 'true' : undefined" />
        <span v-if="comNome">{{ NOME_MARCA[f] }}</span>
      </span>
    </template>
  </span>
</template>
