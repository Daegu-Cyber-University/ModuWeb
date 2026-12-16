/**
 * @fileoverview 페이지를 떠나는 이벤트(beforeunload·pagehide) 뒤에도 위젯이 동작하는지
 * @description init()이 beforeunload·pagehide에 cleanup()을 걸어 두어, 이벤트 한 번에 전역 위임 리스너가
 *              모두 제거됐다. 위젯은 화면에 남지만 패널 설정·낭독·음성 명령 버튼이 반응하지 않았다.
 *              - 뒤로 가기로 bfcache에서 돌아오면(pagehide persisted → pageshow persisted) 위젯이 죽어 있다
 *              - beforeunload 뒤 페이지에 남으면(이탈 확인 창에서 머물기 등) 위젯이 죽어 있다
 *              떠날 때 필요한 일은 진행 중인 낭독과 음성 인식(마이크)을 멈추는 것뿐이다.
 *              실제 WAT 인스턴스(init 포함)에 가짜 speechSynthesis·SpeechRecognition을 넣어 확인한다.
 */
import { jest, describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { WAT } from '../../src/wat/WAT.js';

class FakeRecognition {
	constructor() {
		this.started = 0;
		this.aborted = 0;
		FakeRecognition.instances.push(this);
	}
	start() {
		this.started++;
		if (this.onstart) this.onstart();
	}
	abort() {
		this.aborted++;
	}
	stop() {}
}
FakeRecognition.instances = [];

let plugin;
const saved = {};

function firePageHide(persisted) {
	const event = new Event('pagehide');
	event.persisted = persisted;
	window.dispatchEvent(event);
}

function firePageShow(persisted) {
	const event = new Event('pageshow');
	event.persisted = persisted;
	window.dispatchEvent(event);
}

const button = id => document.getElementById(id);
const isActive = id => button(id).classList.contains('active');

beforeEach(async () => {
	jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
	saved.fetch = global.fetch;
	saved.speechSynthesis = window.speechSynthesis;
	saved.Utterance = global.SpeechSynthesisUtterance;
	saved.SpeechRecognition = window.SpeechRecognition;
	global.fetch = jest.fn(() => Promise.reject(new Error('no network')));
	window.speechSynthesis = {
		speaking: false, pending: false, paused: false,
		speak: jest.fn(), cancel: jest.fn(), pause: jest.fn(), resume: jest.fn(),
		getVoices: () => [], addEventListener: () => {}, removeEventListener: () => {}
	};
	global.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
	FakeRecognition.instances = [];
	window.SpeechRecognition = FakeRecognition;
	localStorage.clear();
	document.body.innerHTML = '<main><p>본문 첫 문단입니다.</p><p>둘째 문단입니다.</p></main>';

	plugin = new WAT({});
	const ready = plugin.init();
	jest.advanceTimersByTime(5000);
	await ready;
});

afterEach(() => {
	plugin.cleanup();
	jest.useRealTimers();
	global.fetch = saved.fetch;
	window.speechSynthesis = saved.speechSynthesis;
	global.SpeechSynthesisUtterance = saved.Utterance;
	window.SpeechRecognition = saved.SpeechRecognition;
	document.body.innerHTML = '';
});

describe('페이지를 떠나는 이벤트 뒤에도 위젯이 동작한다', () => {
	test('beforeunload 뒤 페이지에 남아도 패널 버튼이 반응한다', () => {
		window.dispatchEvent(new Event('beforeunload'));
		button('wat-button-tts_focus_toggle').click();
		expect(isActive('wat-button-tts_focus_toggle')).toBe(true);
	});

	test('뒤로 가기로 bfcache에서 돌아와도 패널 버튼이 반응한다', () => {
		firePageHide(true);
		firePageShow(true);
		button('wat-button-tts_focus_toggle').click();
		expect(isActive('wat-button-tts_focus_toggle')).toBe(true);
	});
});

describe('pagehide 때 진행 중인 낭독과 음성 인식은 멈춘다', () => {
	test('자동 낭독을 멈추고 버튼도 꺼진 상태로 돌린다', () => {
		button('wat-button-tts_toggle').click();
		expect(isActive('wat-button-tts_toggle')).toBe(true);
		window.speechSynthesis.cancel.mockClear();

		firePageHide(true);

		expect(window.speechSynthesis.cancel).toHaveBeenCalled();
		expect(isActive('wat-button-tts_toggle')).toBe(false);
	});

	test('포커스 낭독은 발화만 취소하고 모드는 켜 둔다', () => {
		button('wat-button-tts_focus_toggle').click();
		window.speechSynthesis.cancel.mockClear();

		firePageHide(true);

		expect(window.speechSynthesis.cancel).toHaveBeenCalled();
		expect(isActive('wat-button-tts_focus_toggle')).toBe(true);
	});

	test('음성 명령을 끄고(인식 중단·상태창 제거) 버튼도 꺼진 상태로 돌린다', () => {
		button('wat-button-stt_start').click();
		expect(isActive('wat-button-stt_start')).toBe(true);
		expect(FakeRecognition.instances).toHaveLength(1);

		firePageHide(true);

		expect(FakeRecognition.instances[0].aborted).toBeGreaterThan(0);
		expect(document.getElementById('wat-voice-status')).toBeNull();
		expect(isActive('wat-button-stt_start')).toBe(false);
	});
});
