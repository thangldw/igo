import { analyzePosition } from './search-engine.js';
import { suggestDead } from './dead-stones.js';
import { empty, move } from './engine.js';
import { mctsMove, winrate } from './mcts.js';
import { handicapPoints, recordKomi } from './game-record.js';
import { reviewGame } from './game-review.js';
import { loadNet, netMove, netSearch } from './katago-bot.js';
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'coach') {
      const net = await loadNet();
      self.postMessage(
        reviewGame(net, data.record, {
          onProgress: (progress, total) => self.postMessage({ progress, total }),
        })
      );
      return;
    }
    if (data.type === 'net') {
      const net = await loadNet();
      self.postMessage(
        data.timeMs
          ? netSearch(net, data.board, data.size, 2, data.history, data.recent, data.komi, {
              timeMs: data.timeMs,
            })
          : netMove(net, data.board, data.size, 2, data.history, data.recent, data.komi, {
              temperature: data.temperature,
            })
      );
      return;
    }
    if (data.type === 'dead') self.postMessage({ dead: suggestDead(data.board, data.size) });
    else if (data.type === 'mcts')
      self.postMessage(
        mctsMove(data.board, data.size, 2, data.history, { komi: data.komi, timeMs: data.timeMs })
      );
    else if (data.type === 'graph') {
      // Black's winrate after every move, by plain playouts; the biggest drops on Black's moves are mistakes.
      const { record } = data,
        n = record.size,
        komi = recordKomi(record),
        playouts = n <= 9 ? 96 : n <= 13 ? 48 : 24;
      let board = empty(n);
      for (const p of handicapPoints(n, record.handicap || 0)) board[p] = 1;
      const history = [board.join('')],
        graph = [winrate(board, n, record.handicap ? 2 : 1, komi, { playouts })],
        drops = [];
      for (let k = 0; k < record.moves.length; k++) {
        const m = record.moves[k];
        if (m.point !== -1) {
          const r = move(board, m.point, m.color, n, history);
          if (r.error) throw Error(r.error);
          board = r.board;
          history.push(board.join(''));
        }
        graph.push(winrate(board, n, 3 - m.color, komi, { playouts, seed: k + 11 }));
        if (m.color === 1)
          drops.push({ move: k + 1, point: m.point, drop: graph[k] - graph[k + 1] });
        self.postMessage({ progress: k + 1, total: record.moves.length });
      }
      drops.sort((a, b) => b.drop - a.drop);
      self.postMessage({ graph, mistakes: drops.filter((d) => d.drop >= 0.12).slice(0, 3) });
    } else if (data.type === 'move')
      self.postMessage({ result: analyzePosition(data.board, data.size, 2, data.history) });
    else {
      const { record } = data;
      let board = empty(record.size),
        history = [board.join('')];
      const findings = [];
      for (let k = 0; k < record.moves.length; k++) {
        const m = record.moves[k];
        if (m.color === 1) {
          const r = analyzePosition(board, record.size, 1, history, m.point);
          if (r.actual && r.best.point !== m.point)
            findings.push({
              move: k + 1,
              played: m.point,
              ...r.best,
              gap: r.best.value - r.actual.value,
            });
          self.postMessage({ progress: k + 1, total: record.moves.length });
        }
        if (m.point !== -1) {
          const r = move(board, m.point, m.color, record.size, history);
          if (r.error) throw Error(r.error);
          board = r.board;
          history.push(board.join(''));
        }
      }
      findings.sort((a, b) => b.gap - a.gap);
      self.postMessage({ findings: findings.slice(0, 5) });
    }
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
