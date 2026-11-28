/** Painel "Último lance": peça, lance em notação, classificação e melhor alternativa. */
import type { Move } from 'chess.js';
import { MOVE_CLASS_INFO } from '../../analysis/classify';
import { ENGINE_NAME } from '../../analysis/engine';
import type { MoveAnalysis } from '../../analysis/useMoveAnalysis';
import { COLOR_NAME_PT, formatSan } from '../../chess/core';
import { Piece } from '../pieces/Piece';

export function ClassGlyph({ a, size = 'sm' }: { a: MoveAnalysis; size?: 'sm' | 'lg' }) {
  const info = MOVE_CLASS_INFO[a.cls];
  return (
    <span className={`class-glyph ${size} c-${a.cls}`} style={{ background: info.color }} title={info.name} aria-label={info.name}>
      {info.glyph}
    </span>
  );
}

export function LastMoveCard({
  move,
  ply,
  analysis,
  notation,
  pieceSet,
  enabled,
  engineStatus,
}: {
  move: Move | null;
  ply: number;
  analysis: MoveAnalysis | 'pending' | 'error' | undefined;
  notation: 'pt' | 'intl';
  pieceSet: string;
  enabled: boolean;
  engineStatus: string;
}) {
  if (!move) {
    return (
      <div className="last-move-card empty">
        <span className="lm-label">Último lance</span>
        <p className="muted small">Faça o primeiro lance — ele aparece aqui.</p>
      </div>
    );
  }
  const a = analysis && typeof analysis === 'object' ? analysis : null;
  const info = a ? MOVE_CLASS_INFO[a.cls] : null;
  const showBest = a && a.bestSan && ['inaccuracy', 'mistake', 'blunder', 'good'].includes(a.cls);
  return (
    <div className={`last-move-card ${a ? `c-${a.cls}` : ''}`} style={info ? ({ '--cls': info.color } as React.CSSProperties) : undefined}>
      <span className="lm-label">
        Último lance · {COLOR_NAME_PT[move.color]} · {Math.ceil(ply / 2)}.{move.color === 'b' ? '..' : ''}
      </span>
      <div className="lm-main">
        <span className="lm-piece">
          <Piece type={move.promotion ?? move.piece} color={move.color} set={pieceSet} />
        </span>
        <span className="lm-san">{formatSan(move.san, notation)}</span>
        {a && <ClassGlyph a={a} size="lg" />}
      </div>
      {enabled ? (
        a ? (
          <div className="lm-verdict">
            <strong style={{ color: info!.color }}>{info!.name}</strong>
            <span className="muted small">{info!.text}</span>
            {showBest && (
              <span className="small">
                Melhor era <strong>{formatSan(a.bestSan!, notation)}</strong>.
              </span>
            )}
          </div>
        ) : analysis === 'error' ? (
          <p className="muted small">Não foi possível analisar este lance.</p>
        ) : (
          <p className="muted small lm-pending">
            <span className="spinner" aria-hidden="true" /> Analisando com {ENGINE_NAME}…
          </p>
        )
      ) : (
        <p className="muted small">Classificação de lances desligada nos Ajustes.</p>
      )}
      {enabled && (
        <span className="lm-foot">
          Análise: {ENGINE_NAME}
          {a ? ` · profundidade ${a.depth}` : engineStatus === 'unavailable' ? ' (indisponível)' : ''}
        </span>
      )}
    </div>
  );
}
