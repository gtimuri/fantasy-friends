export default function PlayerAvatar({ id, name, className = "w-12 h-12" }) {
  return (
    <img 
      src={`/players/${id}.png`} 
      loading={className === 'market-photo' ? 'lazy' : undefined}
      alt={name || 'Player'}
      onError={(e) => {
        e.target.onerror = null; // Защита от бесконечного цикла
        e.target.src = '/players/default.png'; // Заглушка, если картинки нет
      }}
      className={className === "tile-portrait" ? className : `rounded-full object-cover bg-gray-200 ${className}`}
    />
  );
}
