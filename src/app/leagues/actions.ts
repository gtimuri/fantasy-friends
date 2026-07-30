'use server';

import { createClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Генерация случайного кода приглашения (6 символов)
function generateInviteCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Создание приватной лиги
export async function createLeague(formData: FormData) {
  const name = formData.get('name') as string;
  const userId = formData.get('userId') as string;

  if (!name || !userId) {
    return { error: 'Укажите название лиги' };
  }

  const inviteCode = generateInviteCode();

  // 1. Создаем лигу в базе данных
  const { data: league, error: leagueError } = await supabase
    .from('leagues')
    .insert([{ name, invite_code: inviteCode, created_by: userId }])
    .select()
    .single();

  if (leagueError) {
    return { error: leagueError.message };
  }

  // 2. Автоматически добавляем создателя в участники этой лиги
  const { error: memberError } = await supabase
    .from('league_members')
    .insert([{ league_id: league.id, user_id: userId }]);

  if (memberError) {
    return { error: memberError.message };
  }

  revalidatePath('/leagues');
  return { success: true, inviteCode };
}

// Вступление в лигу по коду
export async function joinLeagueByCode(formData: FormData) {
  const inviteCode = (formData.get('inviteCode') as string)?.trim().toUpperCase();
  const userId = formData.get('userId') as string;

  if (!inviteCode || !userId) {
    return { error: 'Введите код приглашения' };
  }

  // 1. Находим лигу по инвайт-коду
  const { data: league, error: leagueError } = await supabase
    .from('leagues')
    .select('id')
    .eq('invite_code', inviteCode)
    .single();

  if (leagueError || !league) {
    return { error: 'Лига с таким кодом не найдена' };
  }

  // 2. Добавляем пользователя в участники лиги
  const { error: joinError } = await supabase
    .from('league_members')
    .insert([{ league_id: league.id, user_id: userId }]);

  if (joinError) {
    // Ошибка уникального ключа (если пользователь уже в лиге)
    if (joinError.code === '23505') {
      return { error: 'Вы уже состоите в этой лиге' };
    }
    return { error: joinError.message };
  }

  revalidatePath('/leagues');
  return { success: true };
}