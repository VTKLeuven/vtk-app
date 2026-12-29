import { useState } from 'react';
import { createRoot } from 'react-dom/client';

import { GameView } from '../../../src/components/spel/games';
import { ScreenDragArea } from '../../../src/components/spel/ScreenDrag';
import { StopContext } from '../../../src/components/spel/wereld/play';
import { Maat } from './shims/layout';

/** Eén spel over het hele venster: `?s=<spel>&z=<zaadje>&taal=en`. Na het spel staat de score er. */
function Proef() {
  const vraag = new URLSearchParams(location.search);
  const spel = vraag.get('s');
  const zaad = Number(vraag.get('z') ?? 1);
  const [score, setScore] = useState(null);
  if (!spel) return <p>Zet een spel in het adres, bijvoorbeeld ?s=duim&amp;z=3&amp;taal=en</p>;
  if (score !== null) return <h1 id="score">{score}</h1>;
  return (
    <Maat.Provider value={{ width: innerWidth, height: innerHeight }}>
      <ScreenDragArea style={{ flex: 1 }}>
        <StopContext.Provider value={() => undefined}>
          <GameView game={spel} seed={zaad} onDone={setScore} />
        </StopContext.Provider>
      </ScreenDragArea>
    </Maat.Provider>
  );
}
createRoot(document.getElementById('root')).render(<Proef />);
