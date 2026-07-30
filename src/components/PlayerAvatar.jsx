export default function PlayerAvatar({ id, name, className = "w-12 h-12" }) {
    console.log('Rendering avatar for:', name, 'ID:', id);
    
  return (
    <img 
      src={`/players/${id}.png`} 
      alt={name || 'Player'}
      onError={(e) => {
        e.target.onerror = null; // Защита от бесконечного цикла
        e.target.src = '/players/default.png'; // Заглушка, если картинки нет
      }}
      className={`rounded-full object-cover bg-gray-200 ${className}`}
    />
  );
}