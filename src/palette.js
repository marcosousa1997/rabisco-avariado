export const CAT_COLOR = {
  'Animais': '#F4A259', 'Comida': '#E85D75', 'Coisas': '#8E9AAF', 'Lugares': '#4DA3FF',
  'Profissões': '#7B6CF6', 'Ações': '#FF6B5A', 'Natureza': '#6CC551', 'Transportes': '#2EC4B6',
  'Desporto e lazer': '#FFC23D', 'Em casa': '#C8A27A', 'Roupa e acessórios': '#FF8FC1', 'Cultura e festas': '#B565D9'
};
export const BONUS_COLOR = { cat: '#FF8A1F', free: '#C9B458' };

/** Cor de uma opção do cartão ({kind, cat}) ou de uma dica (texto). */
export function catColor(o) {
  if (typeof o === 'string') return CAT_COLOR[o] || BONUS_COLOR.cat; // dica: categoria normal ou bónus
  if (o.kind === 'free') return BONUS_COLOR.free;
  if (o.kind === 'cat') return BONUS_COLOR.cat;
  return CAT_COLOR[o.cat] || '#FFD447';
}
