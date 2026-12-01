# sky-theme

A pixel-art lakeside backdrop for the **Claude desktop app's chat**, drawn as a mod.
It only changes the area behind the conversation; the rest of the app keeps your own theme.

픽셀아트 호숫가 풍경을 Claude 데스크톱 앱 **대화창 배경**으로 깔아 주는 mod예요. 대화창 뒤 배경만 바뀌고, 나머지 UI는 사용자의 기존 테마를 그대로 써요. (한국어 설명은 아래에 있어요.)

## What it does

- **The sun and moon follow your computer's clock.** The sun rises on the left at 06:00, is highest at noon and sets on the right at 18:00. The moon takes the night. Both reflect on the lake, and sink behind the mountains at the horizon.
- **The sky follows the weather.** Colors shift with the time of day, warm up or cool down with the outside temperature, and wash out when it is cloudy, rainy or snowy. Weather comes from [Open-Meteo](https://open-meteo.com) (free, no API key) and refreshes every 10 minutes. Offline, it falls back to the clock alone.
- **Details:** snowy mountains, mirrored in the water; pines on both shores; drifting mist; stars at night with a few shooting stars; flocks of birds by day; clouds on overcast days.
- **Readable text:** the middle of the scene (where the words sit) is darkened so text stays legible, while the shores stay bright.

## Install

The mod needs a Claude app that supports mods (hooks modules). Install it from this repository's marketplace.

At the prompt of a terminal session:

```
/plugin install sky-theme --marketplace tenmeneat/claude_code_window
```

From a shell:

```
claude plugin install sky-theme --marketplace tenmeneat/claude_code_window
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `tenmeneat/claude_code_window`, then **Add plugin**.

Choose the **user** scope so it applies to every session. A session you already had open needs to be closed and reopened to pick it up.

## Settings

| Option | Default | What it does |
| --- | --- | --- |
| `latitude` | `37.5665` (Seoul) | Latitude of the place whose temperature and weather tint the sky. |
| `longitude` | `126.978` (Seoul) | Longitude of the same place. |

Only these two numbers are sent to Open-Meteo, to fetch the current temperature and weather code. Nothing else leaves your machine.

## Tuning

Not options, but easy to edit in the source:

- `hooks/scene.ts`: `DIM` (how dark the middle is, 0 to 1, default `0.7`).
- `hooks/register.tsx`: `DIM` (how far the sky is pulled toward night, default `0.55`), `REFRESH_MS` (weather refresh), and the sky and temperature colors.

## Notes

- Early version (0.1.0). Written and tried on the Windows desktop app only; it has not been through `claude plugin validate`.
- The scene is redrawn from your clock once a minute, so the sun and moon creep across; a redraw can flicker very slightly.
- The artwork is original pixel art made for this mod. It is not Anthropic's mascot or artwork, and this project is not affiliated with Anthropic.

## License

MIT, see [LICENSE](LICENSE).

---

## 한국어

### 하는 일

- **해와 달이 컴퓨터 시계를 따라가요.** 해는 06시에 왼쪽에서 떠서 정오에 가장 높고 18시에 오른쪽으로 져요. 밤에는 달이 뜨고, 둘 다 호수에 비치며 지평선 근처에서는 산에 가려져요.
- **하늘이 날씨를 따라가요.** 시간대별 하늘색, 바깥 기온에 따른 따뜻함/차가움, 흐림·비·눈일 때 옅어지는 채도를 반영해요. 날씨는 [Open-Meteo](https://open-meteo.com)(무료, API 키 없음)에서 10분마다 가져오고, 인터넷이 안 되면 시계만 써요.
- **디테일:** 눈 덮인 산과 호수에 비친 그림자, 양쪽 호숫가 침엽수, 흐르는 안개, 밤에는 별과 별똥별, 낮에는 새 떼, 흐린 날엔 구름.
- **글자 가독성:** 글자가 올라가는 가운데는 어둡게 눌러서 글자가 잘 보이고, 양쪽 호숫가는 밝게 둬요.

### 설치

터미널 세션에서:

```
/plugin install sky-theme --marketplace tenmeneat/claude_code_window
```

셸에서:

```
claude plugin install sky-theme --marketplace tenmeneat/claude_code_window
```

데스크톱 앱에서는 `/plugin`이 안 돌아가요. 프롬프트 상자 옆 **+** → **Plugins** → **Add marketplace**에 `tenmeneat/claude_code_window` 입력 → **Add plugin** 순서로 하세요.

모든 세션에 적용하려면 **user** 범위로 설치하세요. 이미 열려 있던 세션은 닫았다가 다시 열어야 적용돼요.

### 설정

설치할 때(또는 설정 메뉴에서) `latitude`, `longitude`를 본인이 있는 곳의 좌표로 바꾸면 그곳의 기온과 날씨를 반영해요. 기본값은 서울이에요. Open-Meteo로는 이 좌표 두 숫자만 전송돼요.

### 참고

- 초기 버전(0.1.0)이에요. Windows 데스크톱 앱에서만 써봤고 `claude plugin validate`는 거치지 않았어요.
- 해와 달의 위치는 1분마다 다시 그려서 갱신해요. 그때 아주 잠깐 깜빡일 수 있어요.
- 그림은 이 mod를 위해 직접 그린 도트예요. Anthropic의 마스코트나 아트워크가 아니고, Anthropic과 관련이 없는 프로젝트예요.
