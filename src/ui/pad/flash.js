// The moments that fill the whole phone with one colour.
const DEATH_RED = '#ff1f2d';

const HERE = ['alive', 'paused', 'lost']; // states a soldier in the fight can come back from

// Answers every "you" with a colour or null: red for a hit that kills, the soldier's own when he has landed.
export function createFlash() {
  let hp = 0; // as of the last message
  let coming = false; // is he on his way into the fight?
  return (you) => {
    const died = hp > 0 && you.hp <= 0;
    ({ hp } = you);
    if (!HERE.includes(you.state)) coming = true;
    if (died) return DEATH_RED;
    if (!coming || you.state !== 'alive' || you.locked) return null; // a parachute locks his hands
    coming = false;
    return you.color;
  };
}
