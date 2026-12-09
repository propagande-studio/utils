import { expect, mock, spyOn, test } from "bun:test";
import { Viewport } from "./Viewport";

test("forceResize publishes the current height even when the stable iOS viewport has not changed", () => {
    const windowStub = {
        innerWidth: 390,
        innerHeight: 700,
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
        addEventListener() {},
        removeEventListener() {},
    };
    const globals = {
        window: windowStub,
        document: {
            createElement: () => ({ offsetHeight: 800, style: {}, remove() {} }),
            body: { appendChild() {} },
            documentElement: { style: { setProperty() {} } },
            addEventListener() {},
            removeEventListener() {},
        },
        navigator: { platform: "iPhone", userAgent: "iPhone" },
        CSS: { supports: () => true },
    };
    const originals = Object.keys(globals).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
    for (const [name, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, name, { configurable: true, value });
    }

    const viewport = new Viewport();
    const onResize = mock((_size: { width: number; height: number }) => {});
    const updateThrottled = spyOn(viewport, "updateThrottled").mockImplementation(() => {});
    viewport.add(onResize, 0, true);

    try {
        viewport.start();
        windowStub.innerHeight = 600;

        viewport.onResize();
        expect(viewport.height).toBe(700);
        expect(onResize).not.toHaveBeenCalled();
        expect(updateThrottled).not.toHaveBeenCalled();

        viewport.forceResize();
        expect(viewport.height).toBe(600);
        expect(viewport.previousHeight).toBe(700);
        expect(onResize).toHaveBeenCalledTimes(1);
        expect(onResize).toHaveBeenCalledWith({ width: 390, height: 600 }, viewport);
        expect(updateThrottled).toHaveBeenCalledTimes(1);

        windowStub.innerHeight = 650;
        viewport.onResize();
        expect(viewport.height).toBe(600);
        expect(onResize).toHaveBeenCalledTimes(1);
        expect(updateThrottled).toHaveBeenCalledTimes(1);
    } finally {
        viewport.stop();
        updateThrottled.mockRestore();
        for (const [name, original] of originals) {
            if (original) Object.defineProperty(globalThis, name, original);
            else Reflect.deleteProperty(globalThis, name);
        }
    }
});
