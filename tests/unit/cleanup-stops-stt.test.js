/**
 * @fileoverview 위젯 cleanup()이 음성 명령(STT)을 멈추는지
 * @description cleanup()은 낭독(TTS)은 ttsManager.destroy()로 정리했지만 음성 명령은 멈추지 않았다.
 *              그래서 정리한 뒤에도 음성 인식이 살아 있어 인식이 끝날 때마다 다시 시작하고,
 *              화면 위 음성 명령 상태창(#wat-voice-status)도 남았다.
 *              실제 WAT 인스턴스에 가짜 SpeechRecognition을 넣어 확인한다.
 */
import { jest, describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { WAT } from '../../src/wat/WAT.js';

/** 만들어진 인식 인스턴스를 모두 기록하는 가짜 SpeechRecognition */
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
	/** 브라우저가 인식 세션을 끝낼 때처럼 onend를 부른다 */
	end() {
		if (this.onend) this.onend();
	}
}
FakeRecognition.instances = [];

let plugin;
let originalRecognition;

beforeEach(() => {
	jest.useFakeTimers();
	FakeRecognition.instances = [];
	originalRecognition = window.SpeechRecognition;
	window.SpeechRecognition = FakeRecognition;
	document.body.innerHTML = '';
	plugin = new WAT({});
});

afterEach(() => {
	jest.useRealTimers();
	window.SpeechRecognition = originalRecognition;
	document.body.innerHTML = '';
});

describe('cleanup()은 켜진 음성 명령을 멈춘다', () => {
	beforeEach(() => {
		plugin.sttManager.toggleVoiceCommand();
		// 전제: 음성 명령이 켜져 인식이 시작되고 상태창이 떠 있다
		expect(FakeRecognition.instances).toHaveLength(1);
		expect(FakeRecognition.instances[0].started).toBe(1);
		expect(document.getElementById('wat-voice-status')).not.toBeNull();
	});

	test('진행 중인 인식을 중단하고 상태를 비활성으로 돌린다', () => {
		plugin.cleanup();
		expect(FakeRecognition.instances[0].aborted).toBeGreaterThan(0);
		expect(plugin.sttManager.voiceCommand.currentState).toBe('inactive');
		expect(plugin.sttManager.currentState).toBe('inactive');
	});

	test('음성 명령 상태창을 지운다', () => {
		plugin.cleanup();
		expect(document.getElementById('wat-voice-status')).toBeNull();
	});

	test('정리한 뒤 인식이 끝나도 다시 시작하지 않는다', () => {
		plugin.cleanup();
		FakeRecognition.instances[0].end();
		jest.advanceTimersByTime(60000);
		expect(FakeRecognition.instances).toHaveLength(1);
		expect(FakeRecognition.instances[0].started).toBe(1);
	});
});

test('음성 명령을 켜지 않았어도 cleanup()은 오류 없이 끝나고 인식을 만들지 않는다', () => {
	expect(() => plugin.cleanup()).not.toThrow();
	expect(FakeRecognition.instances).toHaveLength(0);
	expect(plugin.sttManager.currentState).toBe('inactive');
});
