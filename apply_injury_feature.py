#!/usr/bin/env python3
from pathlib import Path
import argparse
import shutil
import sys
import difflib

parser = argparse.ArgumentParser(
    description="Fantasy & Friends injury-selection patch. Default mode is dry-run."
)
parser.add_argument("--check", action="store_true", help="Dry-run / anchor check only (default).")
parser.add_argument("--apply", action="store_true", help="Apply the two production-file changes.")
args = parser.parse_args()

if args.check and args.apply:
    print("ERROR: choose --check or --apply, not both.")
    sys.exit(2)

apply_mode = args.apply

root = Path.cwd()
page = root / "src/app/[league]/squad/page.tsx"
source_badge = Path(__file__).resolve().parent / "assets/injury-badge.png"
dest_badge = root / "public/icons/injury-badge.png"

def abort(message):
    print(f"ABORT: {message}")
    sys.exit(1)

if not (root / "package.json").exists():
    abort("Run from the Fantasy & Friends repository root.")
if not page.exists():
    abort("Missing src/app/[league]/squad/page.tsx")
if not source_badge.exists():
    abort("Missing package asset assets/injury-badge.png")

original = page.read_text(encoding="utf-8")
text = original

hard_block = """      if (isPlayerInjured(player)) {
        return alert(`${player.name}: ${getInjuryLabel(player.injury_status)}. Добавление в состав недоступно.`);
      }

"""
if hard_block not in text:
    abort("Injury hard-block anchor not found. Current main differs; merge manually.")
text = text.replace(hard_block, "", 1)

old_button = """                          <button disabled={isDeadlinePassed || (!isSelected && isPlayerInjured(player))} onClick={() => togglePlayerSelection(player)} className={`w-8 h-8 flex items-center justify-center rounded-lg transition ${isDeadlinePassed || (!isSelected && isPlayerInjured(player)) ? 'opacity-50 bg-zinc-800 text-zinc-500 cursor-not-allowed' : isSelected ? 'bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white' : 'bg-[#00e676]/10 text-[#00e676] hover:bg-[#00e676] hover:text-black'}`}>
"""
new_button = """                          <button disabled={isDeadlinePassed} onClick={() => togglePlayerSelection(player)} className={`w-8 h-8 flex items-center justify-center rounded-lg transition ${isDeadlinePassed ? 'opacity-50 bg-zinc-800 text-zinc-500 cursor-not-allowed' : isSelected ? 'bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white' : 'bg-[#00e676]/10 text-[#00e676] hover:bg-[#00e676] hover:text-black'}`}>
"""
if old_button not in text:
    abort("Player-market button anchor not found. Current main differs; merge manually.")
text = text.replace(old_button, new_button, 1)

old_slot_state = """    const isSecretEligible = player ? isSecretEventEligible(player) : false;
    const isSecretChosen = player?.id === secretEventPlayerId;
"""
new_slot_state = """    const isSecretEligible = player ? isSecretEventEligible(player) : false;
    const isSecretChosen = player?.id === secretEventPlayerId;
    const showInjuryBadge = player ? isPlayerInjured(player) : false;
"""
if old_slot_state not in text:
    abort("PitchSlot state anchor not found. Current main differs; merge manually.")
text = text.replace(old_slot_state, new_slot_state, 1)

jersey_anchor = """        <JerseyIcon 
          primary={jerseyStyle.primary}
          secondary={jerseyStyle.secondary}
          pattern={jerseyStyle.pattern}
          isBench={isBench}
          className="w-14 h-14 z-10 group-hover:scale-110 transition-transform" 
        />

        {isCaptain && !isBench && <div className={`absolute -top-2.5 left-6 text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-lg z-20 ring-2 ring-black ${league === 'ucl' ? 'bg-[#2182ff] text-white' : 'bg-[#00e676] text-black'}`}>C</div>}
"""
jersey_replacement = """        <JerseyIcon 
          primary={jerseyStyle.primary}
          secondary={jerseyStyle.secondary}
          pattern={jerseyStyle.pattern}
          isBench={isBench}
          className="w-14 h-14 z-10 group-hover:scale-110 transition-transform" 
        />

        {showInjuryBadge && (
          <img
            src="/icons/injury-badge.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-2.5 z-20 h-5 w-5 object-contain drop-shadow-[0_0_7px_rgba(255,45,65,0.72)]"
          />
        )}

        {isCaptain && !isBench && <div className={`absolute -top-2.5 left-6 text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-lg z-20 ring-2 ring-black ${league === 'ucl' ? 'bg-[#2182ff] text-white' : 'bg-[#00e676] text-black'}`}>C</div>}
"""
if jersey_anchor not in text:
    abort("Jersey/PitchSlot anchor not found. Current main differs; merge manually.")
text = text.replace(jersey_anchor, jersey_replacement, 1)

# Validate result before any write.
for forbidden in [
    "Добавление в состав недоступно.",
    "(!isSelected && isPlayerInjured(player))",
]:
    if forbidden in text:
        abort(f"Old injury restriction remains after simulated patch: {forbidden}")

for required in [
    "const showInjuryBadge = player ? isPlayerInjured(player) : false;",
    'src="/icons/injury-badge.png"',
    "disabled={isDeadlinePassed}",
]:
    if required not in text:
        abort(f"Required fragment missing after simulated patch: {required}")

print("ANCHORS: OK")
print("PATCH SIMULATION: OK")
print()
print("Planned production changes:")
print("- src/app/[league]/squad/page.tsx")
print("- public/icons/injury-badge.png")
print()

if not apply_mode:
    print("DRY-RUN ONLY: no files changed.")
    print("Run with --apply to write the patch.")
    sys.exit(0)

page.write_text(text, encoding="utf-8")
dest_badge.parent.mkdir(parents=True, exist_ok=True)
shutil.copy2(source_badge, dest_badge)

print("APPLIED.")
print("No commit/push/database/API action was performed.")
print()
print("Recommended verification:")
print("  npx tsc --noEmit")
print("  git diff --check")
print("  git diff -- src/app/'[league]'/squad/page.tsx")
print("  git status --short")
