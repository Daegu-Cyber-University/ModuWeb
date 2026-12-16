/**
 * @fileoverview 낭독·음성 명령 타이머가 플러그인 정리와 함께 취소되는지
 * @description 낭독(TTS)·음성 명령(STT) 모듈이 예약한 타이머는 WAT의 추적 래퍼(_setTimeout·_setInterval)로
 *              등록해, 플러그인이 추적 타이머를 지울 때(_cleanupTimersAndFrames, cleanup()에서 호출) 함께 취소되어야 한다.
 *              낭독 모듈은 각자의 destroy()로도 정리하지만, 이 안전장치에 들어 있는지를 따로 고정한다.
 *              플러그인은 WAT.prototype의 실제 래퍼와 정리 함수를 쓴다.
 */
import { jest, describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { WAT } from '../../src/wat/WAT.js';
import { BaseTTS } from '../../src/tts/BaseTTS.js';
import { AutoTTS } from '../../src/tts/AutoTTS.js';
import { FocusTTS } from '../../src/tts/FocusTTS.js';
import { VoiceCommand } from '../../src/stt/VoiceCommand.js';

function makeTrackedPlugin() {
	const plugin = Object.create(WAT.prototype);
	plugin._timers = new Set();
	plugin._intervals = new Set();
	plugin._animationFrames = new Set();
	plugin.state = { get: () => ({}) };
	plugin.textExtractor = { generateTextToRead: element => element.textContent.trim() };
	plugin.showNotification = jest.fn();
	return plugin;
}

function makeTTSManager(plugin) {
	return {
		plugin,
		config: { speechRate: 1, autoAdvanceDelay: 300 },
		getSpeechLang: () => 'ko-KR',
		applyVoice: () => {}
	};
}

let plugin;
let originalSpeechSynthesis;

beforeEach(() => {
	jest.useFakeTimers();
	plugin = makeTrackedPlugin();
	originalSpeechSynthesis = window.speechSynthesis;
	window.speechSynthesis = { speaking: true, pause: jest.fn(), resume: jest.fn(), cancel: jest.fn(), speak: jest.fn() };
});

afterEach(() => {
	jest.useRealTimers();
	window.speechSynthesis = originalSpeechSynthesis;
	document.body.innerHTML = '';
});

describe('플러그인을 정리하면 낭독 타이머도 취소된다', () => {
	test('BaseTTS 하이라이트 제거 예약', () => {
		const tts = new BaseTTS(makeTTSManager(plugin));
		const removeHighlight = jest.spyOn(tts, '_removeHighlight').mockImplementation(() => {});
		tts._scheduleHighlightRemoval(500);
		plugin._cleanupTimersAndFrames();
		jest.advanceTimersByTime(1000);
		expect(removeHighlight).not.toHaveBeenCalled();
	});

	test('BaseTTS 킵얼라이브 인터벌', () => {
		const tts = new BaseTTS(makeTTSManager(plugin));
		tts._startKeepAlive();
		plugin._cleanupTimersAndFrames();
		jest.advanceTimersByTime(30000);
		expect(window.speechSynthesis.pause).not.toHaveBeenCalled();
	});

	test('AutoTTS 다음 요소로 자동 이동 예약', () => {
		const tts = new AutoTTS(makeTTSManager(plugin));
		const moveToNext = jest.spyOn(tts, 'moveToNext').mockImplementation(() => {});
		tts._scheduleAutoAdvance();
		plugin._cleanupTimersAndFrames();
		jest.advanceTimersByTime(1000);
		expect(moveToNext).not.toHaveBeenCalled();
	});

	test('AutoTTS 킵얼라이브 인터벌', () => {
		const tts = new AutoTTS(makeTTSManager(plugin));
		tts._startKeepAlive();
		plugin._cleanupTimersAndFrames();
		jest.advanceTimersByTime(30000);
		expect(window.speechSynthesis.pause).not.toHaveBeenCalled();
	});

	test('FocusTTS 마우스 선택 낭독 예약', () => {
		document.body.innerHTML = '<p id="hostText">본문 문단</p>';
		const tts = new FocusTTS(makeTTSManager(plugin));
		const handleSelection = jest.spyOn(tts, '_handleTextSelection').mockImplementation(() => {});
		tts.enable();
		document.getElementById('hostText').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
		plugin._cleanupTimersAndFrames();
		jest.advanceTimersByTime(1000);
		expect(handleSelection).not.toHaveBeenCalled();
		tts.disable();
	});
});

describe('플러그인을 정리하면 음성 명령 타이머도 취소된다', () => {
	test('VoiceCommand 쿨다운 뒤 재시작 예약', () => {
		const vc = new VoiceCommand({ plugin, config: { language: 'ko-KR', interimResults: false, maxAlternatives: 1 } });
		const restart = jest.spyOn(vc, '_startContinuousRecognition').mockImplementation(() => {});
		vc.currentState = vc.states.WAITING;
		vc._startCooldown();
		plugin._cleanupTimersAndFrames();
		jest.advanceTimersByTime(vc.config.cooldownTime + 1000);
		expect(restart).not.toHaveBeenCalled();
	});
});

describe('정리하지 않으면 예약대로 실행된다 (대조군)', () => {
	test('BaseTTS 하이라이트 제거는 지연 뒤 실행된다', () => {
		const tts = new BaseTTS(makeTTSManager(plugin));
		const removeHighlight = jest.spyOn(tts, '_removeHighlight').mockImplementation(() => {});
		tts._scheduleHighlightRemoval(500);
		jest.advanceTimersByTime(500);
		expect(removeHighlight).toHaveBeenCalledTimes(1);
	});

	test('VoiceCommand 쿨다운이 끝나면 재시작한다', () => {
		const vc = new VoiceCommand({ plugin, config: { language: 'ko-KR', interimResults: false, maxAlternatives: 1 } });
		const restart = jest.spyOn(vc, '_startContinuousRecognition').mockImplementation(() => {});
		vc.currentState = vc.states.WAITING;
		vc._startCooldown();
		jest.advanceTimersByTime(vc.config.cooldownTime);
		expect(restart).toHaveBeenCalledTimes(1);
	});
});
