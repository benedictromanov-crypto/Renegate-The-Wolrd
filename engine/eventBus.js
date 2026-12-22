// Barramento de eventos (pub/sub) do Abyssal Tower
// run:start          — nova run iniciada
// floor:enter        — herói entrou em um andar
// combat:start       — combate iniciado
// turn:start         — turno de um combatente começou
// action:execute     — ação escolhida está sendo executada
// hit:resolved       — ataque resolvido (acerto, erro ou crítico)
// combat:log         — nova linha no log de combate
// hero:damaged       — herói sofreu dano
// hero:zeroHp        — HP do herói chegou a zero
// hero:death         — morte do herói confirmada
// enemy:killed       — inimigo derrotado
// combat:victory     — combate vencido
// codex:unlocked     — entrada do códex desbloqueada
// biome:changed      — bioma atual mudou
// state:changed      — estado do jogo mudou

const listeners = new Map();

export const eventBus = {
  // Retorna uma função que cancela a inscrição
  on(event, handler) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(handler);
    return () => this.off(event, handler);
  },

  off(event, handler) {
    listeners.get(event)?.delete(handler);
  },

  emit(event, payload) {
    // Cópia: handlers podem se inscrever ou sair durante o emit
    for (const handler of [...(listeners.get(event) ?? [])]) {
      try {
        handler(payload);
      } catch (error) {
        console.error(`[eventBus] erro em "${event}":`, error);
      }
    }
  },

  clear() {
    listeners.clear();
  },
};
