declare global {
  interface Window {
    createUnityInstance?: (
      canvas: HTMLCanvasElement,
      cfg: Record<string, unknown>,
      progress?: (p: number) => void
    ) => Promise<UnityInstance>;
    __aialUnityBridge?: { emit: (type: string, payload: string) => void };
  }
}

export type UnityInstance = {
  SendMessage: (obj: string, method: string, arg?: string | number) => void;
};

const EXT_ERR_RE = /chrome-extension:|moz-extension:|MetaMask|ethereum|inpage\.js|evmAsk|solana/i;

export async function loadYchaUnity(
  canvas: HTMLCanvasElement,
  onProgress: (p: number) => void,
  onEvent: (type: string, data: any) => void
): Promise<UnityInstance> {
  window.__aialUnityBridge = {
    emit: (type, payload) => {
      let d: any = {};
      try {
        d = payload ? JSON.parse(payload) : {};
      } catch {
        // ignore parse error
      }
      onEvent(type, d);
    },
  };

  const m = await (await fetch('/unity/build.json', { cache: 'no-cache' })).json();
  if (!window.createUnityInstance) {
    await new Promise<void>((res, rej) => {
      const s = document.createElement('script');
      s.src = `/unity/Build/${m.loader}`;
      s.onload = () => res();
      s.onerror = () => rej(new Error('Unity 로더를 불러오지 못했습니다.'));
      document.head.appendChild(s);
    });
  }

  if (!window.createUnityInstance) throw new Error('createUnityInstance 없음');

  return window.createUnityInstance(
    canvas,
    {
      dataUrl: `/unity/Build/${m.data}`,
      frameworkUrl: `/unity/Build/${m.framework}`,
      codeUrl: `/unity/Build/${m.code}`,
      companyName: 'AIAL',
      productName: 'AIAL Ycha',
      productVersion: m.version || '1',
      devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      matchWebGLToCanvasSize: true,
      errorHandler: (message: unknown, filename: unknown) =>
        EXT_ERR_RE.test(`${message ?? ''} ${filename ?? ''}`),
    },
    onProgress
  );
}
