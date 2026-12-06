import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../core/event-bus.js';
import { LearningController } from '../learning/learning-controller.js';
import { readFileSync } from 'node:fs';

const words = Array.from({ length: 120 }, (_, i) => ({
  id: i + 1,
  word: `limitword${i + 1}`,
  meaning_cn: `释义${i + 1}`,
  meaning_en: `definition ${i + 1}`,
  sentence: `We use limitword${i + 1} today.`,
  phonetic: '/test/',
  level: 2,
  category: 'test',
}));

function createController() {
  localStorage.setItem('wr_word_progress_limit-child', JSON.stringify({
    progress: Object.fromEntries(words.slice(0, 70).map(word => [word.word, {
      word: word.word,
      wordId: word.id,
      status: 'mastered',
      simpleCorrect: true,
      complexCorrect: true,
      simpleWrongCount: 0,
      complexWrongCount: 0,
    }])),
  }));
  const controller = new LearningController(new EventBus(), 'limit-child');
  controller.init(words, { skipUI: true });
  controller.initializeLearningRoute();
  return controller;
}

function finishRound(controller) {
  let safety = 0;
  while (controller.getLearningTask()) {
    if (++safety > 300) throw new Error('Round did not finish');
    const task = controller.getLearningTask();
    if (task.kind === 'intro') controller.revealLearning(task.id);
    else if (task.kind.includes('card')) {
      controller.revealLearning(task.id);
      controller.continueLearning(task.id);
    } else controller.answerLearning(task.question.correctIndex, task.id);
  }
}

describe('100-word daily limit', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 15, 12));
  });

  it('schedules 70 old and 30 new words in ten rounds without changing reward rates', () => {
    const controller = createController();
    let rounds = 0;
    while (controller.startLearning()) {
      rounds++;
      finishRound(controller);
    }
    const progress = controller.getLearningProgress();
    const day = controller.gameState.get('adaptive.days')['2026-11-15'];
    expect(rounds).toBe(10);
    expect(progress).toMatchObject({ completedWords: 100, targetWords: 100, fuelCoinsEarned: 210 });
    expect(day.newWords).toHaveLength(30);
    expect(day.oldWords).toHaveLength(70);
    expect(day.completionBonus).toBe(true);
    expect(controller.gameState.get('fuelCoins')).toBe(210);
    expect(controller.gameState.get('gearCoins')).toBe(2);
  });

  it('shows the 100-word limit in the initial home page markup', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('Up to 100 words per day');
    expect(html).toContain('id="home-quizzes-today">0/100');
  });
});
