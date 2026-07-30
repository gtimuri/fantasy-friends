import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';

config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string
);

async function checkPlayerColumns() {
  console.log('🔍 Проверяем доступные колонки в таблице players...\n');
  
  const potentialColumns = [
    'id', 
    'team_id', 
    'name', 
    'slug', 
    'position', 
    'shirt_number', 
    'market_value', 
    'created_at', 
    'updated_at'
  ];
  
  for (const col of potentialColumns) {
    const { error } = await supabase.from('players').select(col).limit(1);
    if (error) {
      console.log(`❌ Колонка '${col}': отсутствует`);
    } else {
      console.log(`✅ Колонка '${col}': присутствует`);
    }
  }
}

checkPlayerColumns();