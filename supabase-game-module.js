// supabase-game-module.js
// Módulo de integração Supabase para o Caça Palavras Padawan Premium

(function(global) {
  'use strict';

  // ============================================================
  // CONFIGURAÇÃO
  // ============================================================
  const SUPABASE_URL = 'https://hnzomtpvvktkahnlbqlg.supabase.co';
  const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhuem9tdHB2dmt0a2FobmxicWxnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc0MTY5MDAsImV4cCI6MjEwMjk5MjkwMH0.ms31Fz6DaKCZZwgh2_k3GcheCgDNQfTTekE81RSV7qs'

  let supabaseClient = null;
  let currentUser = null;
  let userProfile = null;
  let gameSession = null;

  // ============================================================
  // INICIALIZAÇÃO
  // ============================================================
  function init() {
    if (typeof supabase === 'undefined') {
      console.error('Supabase JS não carregado');
      return false;
    }
    supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    return true;
  }

  // ============================================================
  // AUTH
  // ============================================================
  async function signUp(email, password, metadata) {
    if (!supabaseClient) init();

    // CORREÇÃO: o index.html passa o username como STRING.
    // O Supabase exige que "data" seja um OBJETO (map).
    // Se receber string → transforma em { username: "..." }
    let meta = {};
    if (typeof metadata === 'string' && metadata.trim()) {
      meta = { username: metadata.trim() };
    } else if (metadata && typeof metadata === 'object') {
      meta = metadata;
    }

    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: meta }
    });

    if (error) {
      return { success: false, error: error.message || String(error), user: null, session: null };
    }

    currentUser = data.user;
    if (data.user) {
      await createProfile(data.user.id, meta);
    }

    return {
      success: true,
      error: null,
      user: data.user,
      session: data.session
    };
  }

  async function signIn(email, password) {
    if (!supabaseClient) init();
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      return { success: false, error: error.message || String(error), user: null, session: null };
    }

    currentUser = data.user;
    await loadProfile(data.user.id);

    return {
      success: true,
      error: null,
      user: data.user,
      session: data.session
    };
  }

  async function signOut() {
    if (!supabaseClient) init();
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    currentUser = null;
    userProfile = null;
    gameSession = null;
    return true;
  }

  async function getSession() {
    if (!supabaseClient) init();
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (data.session) {
      currentUser = data.session.user;
      await loadProfile(currentUser.id);
    }
    return data.session;
  }

  async function onAuthStateChange(callback) {
    if (!supabaseClient) init();
    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (session) {
        currentUser = session.user;
        loadProfile(currentUser.id).then(() => callback(event, session));
      } else {
        currentUser = null;
        userProfile = null;
        callback(event, session);
      }
    });
  }

  // ============================================================
  // PERFIL DO USUÁRIO
  // ============================================================
  async function createProfile(userId, metadata) {
    const profile = {
      id: userId,
      username: metadata?.username || 'Padawan',
      coins: 100,
      xp: 0,
      level: 1,
      premium: false,
      premium_until: null,
      items: [],
      games_played: 0,
      games_won: 0,
      total_score: 0,
      created_at: new Date().toISOString()
    };
    const { error } = await supabaseClient.from('profiles').insert(profile);
    if (error) console.error('Erro ao criar perfil:', error);
    userProfile = profile;
    return profile;
  }

  async function loadProfile(userId) {
    const { data, error } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (error) {
      console.error('Erro ao carregar perfil:', error);
      return null;
    }
    userProfile = data;
    return data;
  }

  async function updateProfile(updates) {
    if (!currentUser) throw new Error('Usuário não autenticado');
    const { data, error } = await supabaseClient
      .from('profiles')
      .update(updates)
      .eq('id', currentUser.id)
      .select()
      .single();
    if (error) throw error;
    userProfile = data;
    return data;
  }

  // ============================================================
  // MOEDAS, XP E NÍVEL
  // ============================================================
  async function addCoins(amount) {
    if (!userProfile) return;
    const newCoins = (userProfile.coins || 0) + amount;
    return updateProfile({ coins: newCoins });
  }

  async function spendCoins(amount) {
    if (!userProfile) return false;
    if ((userProfile.coins || 0) < amount) return false;
    const newCoins = userProfile.coins - amount;
    await updateProfile({ coins: newCoins });
    return true;
  }

  async function addXP(amount) {
    if (!userProfile) return;
    let xp = (userProfile.xp || 0) + amount;
    let level = userProfile.level || 1;
    // Level up a cada 1000 XP
    while (xp >= level * 1000) {
      xp -= level * 1000;
      level++;
    }
    return updateProfile({ xp, level });
  }

  // ============================================================
  // LOJA E ITENS
  // ============================================================
  async function getShopItems() {
    const { data, error } = await supabaseClient
      .from('shop_items')
      .select('*')
      .order('price', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function buyItem(itemId) {
    if (!userProfile) throw new Error('Usuário não autenticado');
    // Buscar item
    const { data: item, error } = await supabaseClient
      .from('shop_items')
      .select('*')
      .eq('id', itemId)
      .single();
    if (error || !item) throw new Error('Item não encontrado');

    // Verificar se já possui
    const items = userProfile.items || [];
    if (items.includes(itemId)) throw new Error('Item já possuído');

    // Verificar moedas
    if ((userProfile.coins || 0) < item.price) throw new Error('Moedas insuficientes');

    // Transação
    const newCoins = userProfile.coins - item.price;
    items.push(itemId);
    await updateProfile({ coins: newCoins, items });
    return { success: true, item };
  }

  // ============================================================
  // PROGRESSO DO JOGO
  // ============================================================
  async function saveGameSession(sessionData) {
    if (!currentUser) return;
    const payload = {
      user_id: currentUser.id,
      score: sessionData.score || 0,
      words_found: sessionData.wordsFound || 0,
      total_words: sessionData.totalWords || 0,
      time_seconds: sessionData.timeSeconds || 0,
      difficulty: sessionData.difficulty || 'medium',
      hints_used: sessionData.hintsUsed || 0,
      lives_remaining: sessionData.livesRemaining || 0,
      created_at: new Date().toISOString()
    };
    const { data, error } = await supabaseClient
      .from('game_sessions')
      .insert(payload)
      .select()
      .single();
    if (error) throw error;

    // Atualizar estatísticas do perfil
    const gamesPlayed = (userProfile.games_played || 0) + 1;
    const gamesWon = (userProfile.games_won || 0) + (sessionData.won ? 1 : 0);
    const totalScore = (userProfile.total_score || 0) + (sessionData.score || 0);
    await updateProfile({ games_played: gamesPlayed, games_won: gamesWon, total_score: totalScore });

    gameSession = data;
    return data;
  }

  async function getGameHistory(limit = 10) {
    if (!currentUser) return [];
    const { data, error } = await supabaseClient
      .from('game_sessions')
      .select('*')
      .eq('user_id', currentUser.id)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  }

  // ============================================================
  // LEADERBOARD
  // ============================================================
  async function getLeaderboard(period = 'all', limit = 20) {
    let query = supabaseClient
      .from('profiles')
      .select('id, username, total_score, games_won, level, premium')
      .order('total_score', { ascending: false })
      .limit(limit);

    if (period === 'week') {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      // Leaderboard semanal requer view ou lógica adicional; aqui simplificamos
      query = query.gte('updated_at', weekAgo);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function getPlayerRank() {
    if (!currentUser) return null;
    const { data, error } = await supabaseClient
      .from('profiles')
      .select('id, total_score')
      .order('total_score', { ascending: false });
    if (error) throw error;
    const idx = data.findIndex(p => p.id === currentUser.id);
    return idx >= 0 ? idx + 1 : null;
  }

  // ============================================================
  // PREMIUM / ASSINATURA
  // ============================================================
  async function activatePremium(durationDays = 30) {
    if (!currentUser) throw new Error('Usuário não autenticado');
    const until = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
    return updateProfile({ premium: true, premium_until: until });
  }

  async function checkPremium() {
    if (!userProfile) return false;
    if (!userProfile.premium) return false;
    if (userProfile.premium_until && new Date(userProfile.premium_until) < new Date()) {
      await updateProfile({ premium: false, premium_until: null });
      return false;
    }
    return true;
  }

  // ============================================================
  // REALTIME / SYNC
  // ============================================================
  function subscribeToProfile(userId, callback) {
    if (!supabaseClient) init();
    return supabaseClient
      .channel('profile_changes')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'profiles',
        filter: `id=eq.${userId}`
      }, payload => {
        userProfile = payload.new;
        callback(payload.new);
      })
      .subscribe();
  }

  // ============================================================
  // UTILITÁRIOS
  // ============================================================
  function getCurrentUser() { return currentUser; }
  function getUserProfile() { return userProfile; }
  function getSupabaseClient() { return supabaseClient; }

  // ============================================================
  // SCHEMA HELPER (para criar tabelas via SQL)
  // ============================================================
  const SCHEMA_SQL = `
-- Execute no SQL Editor do Supabase

-- Perfis dos jogadores
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL DEFAULT 'Padawan',
  coins INTEGER DEFAULT 100,
  xp INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  premium BOOLEAN DEFAULT false,
  premium_until TIMESTAMPTZ,
  items JSONB DEFAULT '[]',
  games_played INTEGER DEFAULT 0,
  games_won INTEGER DEFAULT 0,
  total_score INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sessões de jogo
CREATE TABLE IF NOT EXISTS game_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  score INTEGER DEFAULT 0,
  words_found INTEGER DEFAULT 0,
  total_words INTEGER DEFAULT 0,
  time_seconds INTEGER DEFAULT 0,
  difficulty TEXT DEFAULT 'medium',
  hints_used INTEGER DEFAULT 0,
  lives_remaining INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Itens da loja
CREATE TABLE IF NOT EXISTS shop_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  price INTEGER NOT NULL,
  icon TEXT,
  type TEXT DEFAULT ' cosmetic',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Políticas RLS (Row Level Security)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários podem ver seus próprios perfis"
  ON profiles FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Usuários podem atualizar seus próprios perfis"
  ON profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Usuários podem ver histórico próprio"
  ON game_sessions FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir sessões próprias"
  ON game_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Trigger para updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Dados iniciais da loja
INSERT INTO shop_items (name, description, price, icon, type) VALUES
  ('Tema Dourado', 'Tema premium dourado para o grid', 500, '👑', 'theme'),
  ('Tema Neon', 'Tema cyberpunk neon', 300, '💠', 'theme'),
  ('Pacote de Dicas x5', '5 dicas extras por partida', 150, '💡', 'boost'),
  ('Vidas Extras', '+3 vidas no modo difícil', 200, '❤️', 'boost'),
  ('Avatar Premium', 'Avatar exclusivo de Jedi', 400, '🧙‍♂️', 'avatar')
ON CONFLICT DO NOTHING;
`;

  function getSchemaSQL() { return SCHEMA_SQL; }

  // ============================================================
  // EXPORTAÇÃO
  // ============================================================
  const GameAPI = {
    init,
    // Auth
    signUp,
    signIn,
    signOut,
    getSession,
    onAuthStateChange,
    // Perfil
    createProfile,
    loadProfile,
    updateProfile,
    // Economia
    addCoins,
    spendCoins,
    addXP,
    // Loja
    getShopItems,
    buyItem,
    // Jogo
    saveGameSession,
    getGameHistory,
    // Leaderboard
    getLeaderboard,
    getPlayerRank,
    // Premium
    activatePremium,
    checkPremium,
    // Realtime
    subscribeToProfile,
    // Utils
    getCurrentUser,
    getUserProfile,
    getSupabaseClient,
    getSchemaSQL
  };

  // Expor globalmente
  global.GameAPI = GameAPI;

  // Auto-init se supabase já estiver carregado
  if (typeof supabase !== 'undefined') {
    init();
  }


  // ============================================================
  // COMPATIBILIDADE COM index.html (SupabaseGame)
  // ============================================================

  function isInitialized() {
    return supabaseClient !== null;
  }

  function isLoggedIn() {
    return currentUser !== null;
  }

  function getPlayerStats() {
    return userProfile || {};
  }

  function spendEnergy(amount) {
    // Sistema de energia não implementado no módulo original
    // Retorna sucesso para não bloquear o jogo
    return Promise.resolve({ success: true, remaining: 999 });
  }

  function recordGameSession(sessionData) {
    return saveGameSession(sessionData);
  }

  // Wrapper para addCoins aceitar (amount, reason)
  const originalAddCoins = addCoins;
  function addCoinsCompat(amount, reason) {
    return originalAddCoins(amount);
  }

  // Wrapper para buyItem aceitar (itemId, type, price)
  const originalBuyItem = buyItem;
  function buyItemCompat(itemId, type, price) {
    return originalBuyItem(itemId);
  }

  // Adicionar métodos de compatibilidade ao GameAPI
  GameAPI.isInitialized = isInitialized;
  GameAPI.isLoggedIn = isLoggedIn;
  GameAPI.getPlayerStats = getPlayerStats;
  GameAPI.spendEnergy = spendEnergy;
  GameAPI.recordGameSession = recordGameSession;
  GameAPI.addCoins = addCoinsCompat;
  GameAPI.buyItem = buyItemCompat;

  // Criar alias global SupabaseGame
  global.SupabaseGame = GameAPI;

})(typeof window !== 'undefined' ? window : global);
