import { GradientWaveText } from "@/components/ui/gradient-wave-text";

export default function WelcomeScreen() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#060709]">
      <GradientWaveText className="text-3xl md:text-5xl font-black tracking-widest uppercase">
        FANTASY & FRIENDS
      </GradientWaveText>
    </div>
  );
}