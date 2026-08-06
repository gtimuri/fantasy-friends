export default function Rays({ className = "", style = {} }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div 
      className={`absolute inset-0 pointer-events-none overflow-hidden ${className}`} 
      style={style}
    >
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[300px] h-[200px] bg-gradient-to-b from-[#00e676]/20 via-[#00e676]/5 to-transparent blur-3xl rounded-full" />
      <div className="absolute -top-10 left-1/4 w-[150px] h-[150px] bg-gradient-to-b from-emerald-400/15 to-transparent blur-2xl rounded-full" />
    </div>
  );
}