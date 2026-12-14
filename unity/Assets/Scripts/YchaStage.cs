using System;
using System.Collections;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using Newtonsoft.Json;
using UnityEngine;
using UnityEngine.Networking;

[Serializable]
public class YchaCardPayload
{
    public string id;
    public string name;
    public string tier;
    public string subs;
    public string color;
    public string img;
    public int level;
    public int count;
    public int power;
    public bool isXr;
    public bool isNew;
    public bool justXr;
}

[Serializable]
public class YchaPackPayload
{
    public string packTitle;
    public string packAccent;
    public List<YchaCardPayload> cards = new List<YchaCardPayload>();
}

[Serializable]
public class YchaEnhancePayload
{
    public YchaCardPayload card;
    public int prevLevel;
    public int newLevel;
    public bool success;
}

[Serializable]
public class YchaFusePayload
{
    public string mode; // "tier_up" | "mythic"
    public YchaCardPayload resultCard;
    public List<YchaCardPayload> materials = new List<YchaCardPayload>();
}

public class YchaStage : MonoBehaviour
{
    [DllImport("__Internal")] static extern int AialIsEmbedded();
    [DllImport("__Internal")] static extern void AialEmit(string type, string payload);

    static void Emit(string type, object data = null)
    {
        string json = data == null ? "{}" : JsonConvert.SerializeObject(data);
        #if UNITY_WEBGL && !UNITY_EDITOR
        try { if (AialIsEmbedded() == 1) AialEmit(type, json); } catch { }
        #endif
    }

    Material matHoloBase;
    Material matDarkMetal;
    Material matRimGlow;
    Material matBeamAdd;
    Texture2D texCardCrest;
    Texture2D texGlowDot;
    Font uiFont;

    Camera mainCam;
    Vector3 camBasePos = new Vector3(0f, 0.25f, -5.8f);
    float shakeTime;
    float shakeMag;

    Light heroLight;
    Transform stageRoot;
    Transform pedestalRing1;
    Transform pedestalRing2;
    ParticleSystem ambientDust;
    ParticleSystem burstFx;

    enum StageMode { Showcase, PackSealed, PackReveal, Enhance, Fuse }
    StageMode mode = StageMode.Showcase;

    // Showcase card
    CardRig heroRig;
    float rotVelY;
    float targetTiltX;
    float targetTiltY;
    bool dragging;
    Vector2 lastPtr;
    float dragAccum;

    // Pack open state
    GameObject packRoot;
    GameObject packTopLid;
    Material packBodyMat;
    Color packAccentCol = new Color(0.15f, 0.85f, 1f);
    List<CardRig> packCards = new List<CardRig>();
    List<YchaCardPayload> packCardPayloads = new List<YchaCardPayload>();
    bool[] packFlipped;
    int packPage = 0; // carousel page if >5 cards
    float camScrollX = 0f;

    // Enhance / Fuse temp objects
    List<GameObject> tempFxObjs = new List<GameObject>();
    Dictionary<string, Texture2D> texCache = new Dictionary<string, Texture2D>();

    class CardRig
    {
        public GameObject root;
        public MeshRenderer frontRend;
        public Material frontMat;
        public MeshRenderer frameRend;
        public Material frameMat;
        public GameObject haloRing1;
        public GameObject haloRing2;
        public GameObject beamPillar;
        public ParticleSystem auraFx;
        public TextMesh tierText;
        public TextMesh lvText;
        public int index;
        public YchaCardPayload data;
        public Vector3 targetPos;
        public Quaternion targetRot;
        public Vector3 targetScale = Vector3.one;
    }

    void Awake()
    {
        Application.runInBackground = true;
        #if UNITY_WEBGL && !UNITY_EDITOR
        WebGLInput.captureAllKeyboardInput = false;
        #endif
        uiFont = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        LoadMaterials();
        BuildTextures();
        BuildArena();
        BuildDefaultShowcase();
        Emit("ready", new { ok = true });
    }

    void LoadMaterials()
    {
        matHoloBase = Resources.Load<Material>("Materials/HoloCard") ?? new Material(Shader.Find("Standard"));
        matDarkMetal = Resources.Load<Material>("Materials/DarkMetal") ?? new Material(Shader.Find("Standard"));
        matRimGlow = Resources.Load<Material>("Materials/RimGlow") ?? new Material(Shader.Find("Standard"));
        matBeamAdd = Resources.Load<Material>("Materials/AdditiveBeam") ?? new Material(Shader.Find("Unlit/Color"));
    }

    void BuildTextures()
    {
        // Radial glow particle texture
        int sz = 64;
        texGlowDot = new Texture2D(sz, sz, TextureFormat.RGBA32, false);
        for (int y = 0; y < sz; y++)
        for (int x = 0; x < sz; x++)
        {
            float dx = (x + 0.5f) / sz * 2f - 1f;
            float dy = (y + 0.5f) / sz * 2f - 1f;
            float d = Mathf.Sqrt(dx * dx + dy * dy);
            float a = Mathf.Pow(Mathf.Clamp01(1f - d), 2.1f);
            texGlowDot.SetPixel(x, y, new Color(1f, 1f, 1f, a));
        }
        texGlowDot.Apply();

        // Crisp procedural crest texture for non-PNG creator cards
        int w = 256, h = 360;
        texCardCrest = new Texture2D(w, h, TextureFormat.RGBA32, false);
        for (int y = 0; y < h; y++)
        for (int x = 0; x < w; x++)
        {
            float nx = (x / (float)w) * 2f - 1f;
            float ny = (y / (float)h) * 2f - 1f;
            float r = Mathf.Sqrt(nx * nx + ny * ny * 0.7f);
            float diamond = Mathf.Abs(nx) * 1.15f + Mathf.Abs(ny - 0.08f) * 0.9f;
            float ring = Mathf.Exp(-Mathf.Pow((r - 0.52f) * 16f, 2f));
            float core = Mathf.Exp(-r * r * 5.5f);
            float border = (Mathf.Abs(nx) > 0.88f || Mathf.Abs(ny) > 0.91f) ? 0.55f : 0f;
            float shape = Mathf.Clamp01(ring * 0.7f + core * 0.55f + (diamond < 0.34f && diamond > 0.29f ? 0.65f : 0f) + border);
            texCardCrest.SetPixel(x, y, new Color(1f, 1f, 1f, shape * 0.55f));
        }
        texCardCrest.Apply();
    }

    void BuildArena()
    {
        RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
        RenderSettings.ambientLight = new Color(0.28f, 0.32f, 0.45f);
        RenderSettings.fog = true;
        RenderSettings.fogColor = new Color(0.025f, 0.035f, 0.075f);
        RenderSettings.fogDensity = 0.042f;

        var camGo = new GameObject("Main Camera");
        camGo.tag = "MainCamera";
        mainCam = camGo.AddComponent<Camera>();
        mainCam.clearFlags = CameraClearFlags.SolidColor;
        mainCam.backgroundColor = new Color(0.022f, 0.030f, 0.068f, 1f);
        mainCam.fieldOfView = 44f;
        camGo.transform.position = camBasePos;
        camGo.transform.LookAt(new Vector3(0f, 0.1f, 0f));

        var dirGo = new GameObject("KeyLight");
        var dl = dirGo.AddComponent<Light>();
        dl.type = LightType.Directional;
        dl.intensity = 1.15f;
        dl.color = new Color(0.92f, 0.96f, 1f);
        dirGo.transform.rotation = Quaternion.Euler(32f, -25f, 0f);

        var plGo = new GameObject("HeroLight");
        heroLight = plGo.AddComponent<Light>();
        heroLight.type = LightType.Point;
        heroLight.range = 12f;
        heroLight.intensity = 3.2f;
        heroLight.color = new Color(0.2f, 0.85f, 1f);
        plGo.transform.position = new Vector3(0f, 0.6f, -2.5f);

        stageRoot = new GameObject("Stage").transform;

        // Neon floor disc
        var disc = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        Destroy(disc.GetComponent<Collider>());
        disc.transform.SetParent(stageRoot);
        disc.transform.position = new Vector3(0f, -1.75f, 0f);
        disc.transform.localScale = new Vector3(5.6f, 0.06f, 5.6f);
        disc.GetComponent<Renderer>().sharedMaterial = matDarkMetal;

        pedestalRing1 = CreateRingMesh("Ring1", 2.15f, 0.035f, new Color(0.15f, 0.85f, 1f, 0.75f));
        pedestalRing1.SetParent(stageRoot);
        pedestalRing1.position = new Vector3(0f, -1.66f, 0f);
        pedestalRing1.rotation = Quaternion.Euler(90f, 0f, 0f);

        pedestalRing2 = CreateRingMesh("Ring2", 2.75f, 0.025f, new Color(0.95f, 0.45f, 0.85f, 0.65f));
        pedestalRing2.SetParent(stageRoot);
        pedestalRing2.position = new Vector3(0f, -1.67f, 0f);
        pedestalRing2.rotation = Quaternion.Euler(90f, 0f, 0f);

        ambientDust = CreateBurstPS("AmbientDust", 45, 0.055f, 4.5f, true);
        ambientDust.transform.position = new Vector3(0f, -1.2f, 0f);
        var sh = ambientDust.shape;
        sh.shapeType = ParticleSystemShapeType.Box;
        sh.scale = new Vector3(6.5f, 0.5f, 3.5f);
        var vel = ambientDust.velocityOverLifetime;
        vel.enabled = true;
        vel.x = new ParticleSystem.MinMaxCurve(-0.12f, 0.12f);
        vel.y = new ParticleSystem.MinMaxCurve(0.45f, 1.15f);
        vel.z = new ParticleSystem.MinMaxCurve(-0.12f, 0.12f);
        ambientDust.Play();

        burstFx = CreateBurstPS("BurstFX", 0, 0.14f, 1.1f, false);
    }

    Transform CreateRingMesh(string name, float radius, float thickness, Color col)
    {
        var go = new GameObject(name);
        var mf = go.AddComponent<MeshFilter>();
        var mr = go.AddComponent<MeshRenderer>();
        var m = new Material(matBeamAdd);
        SetBeamColor(m, col);
        mr.sharedMaterial = m;

        int segs = 48;
        var verts = new Vector3[segs * 2];
        var tris = new int[segs * 6];
        for (int i = 0; i < segs; i++)
        {
            float a = (i / (float)segs) * Mathf.PI * 2f;
            float ca = Mathf.Cos(a), sa = Mathf.Sin(a);
            verts[i * 2] = new Vector3(ca * (radius - thickness), sa * (radius - thickness), 0f);
            verts[i * 2 + 1] = new Vector3(ca * (radius + thickness), sa * (radius + thickness), 0f);
            int n = (i + 1) % segs;
            int ti = i * 6;
            tris[ti] = i * 2; tris[ti + 1] = i * 2 + 1; tris[ti + 2] = n * 2 + 1;
            tris[ti + 3] = i * 2; tris[ti + 4] = n * 2 + 1; tris[ti + 5] = n * 2;
        }
        var mesh = new Mesh { vertices = verts, triangles = tris };
        mesh.RecalculateNormals();
        mf.sharedMesh = mesh;
        return go.transform;
    }

    ParticleSystem CreateBurstPS(string name, int rate, float size, float life, bool looping)
    {
        var go = new GameObject(name);
        var ps = go.AddComponent<ParticleSystem>();
        var main = ps.main;
        main.loop = looping;
        main.playOnAwake = looping;
        main.startLifetime = life;
        main.startSpeed = looping ? 0.1f : 4.2f;
        main.startSize = size;
        main.maxParticles = 240;
        main.simulationSpace = ParticleSystemSimulationSpace.World;
        var em = ps.emission;
        em.rateOverTime = rate;
        var rend = go.GetComponent<ParticleSystemRenderer>();
        var pm = new Material(matBeamAdd);
        pm.mainTexture = texGlowDot;
        SetBeamColor(pm, new Color(0.4f, 0.9f, 1f, 0.9f));
        rend.sharedMaterial = pm;
        return ps;
    }

    void SetBeamColor(Material m, Color c)
    {
        if (m.HasProperty("_TintColor")) m.SetColor("_TintColor", c);
        if (m.HasProperty("_Color")) m.SetColor("_Color", c);
    }

    void TriggerBurst(Vector3 pos, Color col, int count = 75, float speed = 4.6f)
    {
        burstFx.transform.position = pos;
        var main = burstFx.main;
        main.startColor = col;
        main.startSpeed = new ParticleSystem.MinMaxCurve(speed * 0.45f, speed * 1.25f);
        var rend = burstFx.GetComponent<ParticleSystemRenderer>();
        SetBeamColor(rend.sharedMaterial, col);
        burstFx.Emit(count);
    }

    void ShakeCamera(float mag, float duration)
    {
        shakeMag = Mathf.Max(shakeMag, mag);
        shakeTime = Mathf.Max(shakeTime, duration);
    }

    void BuildDefaultShowcase()
    {
        ClearStageObjects();
        mode = StageMode.Showcase;
        camScrollX = 0f;
        var d = new YchaCardPayload
        {
            id = "c_frieren_aial",
            name = "프리렌",
            tier = "LR",
            color = "#38bdf8",
            img = "/assets/frieren.png",
            level = 0,
            count = 1,
            power = 12000,
        };
        heroRig = CreateCardRig(d, 0);
        heroRig.targetPos = new Vector3(0f, 0.08f, 0f);
        heroRig.targetRot = Quaternion.identity;
        heroRig.root.transform.position = heroRig.targetPos;
    }

    void ClearStageObjects()
    {
        StopAllCoroutines();
        if (heroRig != null && heroRig.root) Destroy(heroRig.root);
        heroRig = null;
        if (packRoot) Destroy(packRoot);
        packRoot = null;
        packTopLid = null;
        foreach (var r in packCards) if (r != null && r.root) Destroy(r.root);
        packCards.Clear();
        foreach (var o in tempFxObjs) if (o) Destroy(o);
        tempFxObjs.Clear();
    }

    Color TierColor(string tier, string fallbackHex)
    {
        switch (tier)
        {
            case "MR": return new Color(1.0f, 0.78f, 0.22f);
            case "LR": return new Color(0.98f, 0.42f, 0.85f);
            case "UR": return new Color(0.98f, 0.28f, 0.44f);
            case "SSR": return new Color(1.0f, 0.80f, 0.14f);
            case "SR": return new Color(0.72f, 0.42f, 0.98f);
            case "R": return new Color(0.28f, 0.62f, 0.98f);
            default:
                if (ColorUtility.TryParseHtmlString(fallbackHex, out var c)) return c;
                return new Color(0.55f, 0.65f, 0.78f);
        }
    }

    CardRig CreateCardRig(YchaCardPayload d, int index)
    {
        var rig = new CardRig { data = d, index = index };
        var root = new GameObject($"Card_{d.id}");
        rig.root = root;
        Color tCol = TierColor(d.tier, d.color);

        // Slab core
        var slab = GameObject.CreatePrimitive(PrimitiveType.Cube);
        slab.transform.SetParent(root.transform, false);
        slab.transform.localScale = new Vector3(1.68f, 2.38f, 0.07f);
        var frameMat = new Material(matRimGlow);
        frameMat.color = Color.Lerp(new Color(0.18f, 0.22f, 0.30f), tCol, 0.55f);
        frameMat.SetColor("_EmissionColor", tCol * (d.tier == "MR" ? 1.4f : d.tier == "LR" ? 0.9f : 0.38f));
        rig.frameMat = frameMat;
        rig.frameRend = slab.GetComponent<MeshRenderer>();
        rig.frameRend.sharedMaterial = frameMat;

        // Add box collider on root for click raycasts
        var col = root.AddComponent<BoxCollider>();
        col.size = new Vector3(1.72f, 2.42f, 0.12f);
        Destroy(slab.GetComponent<Collider>());

        // Front holo face
        var front = GameObject.CreatePrimitive(PrimitiveType.Quad);
        Destroy(front.GetComponent<Collider>());
        front.transform.SetParent(root.transform, false);
        front.transform.localPosition = new Vector3(0f, 0f, -0.042f);
        front.transform.localScale = new Vector3(1.56f, 2.24f, 1f);
        var fm = new Material(matHoloBase);
        fm.SetColor("_BaseColor", tCol * 0.65f);
        fm.SetColor("_TierColor", tCol);
        float holo = d.tier == "MR" ? 2.1f : d.tier == "LR" ? 1.7f : d.tier == "UR" ? 1.35f : d.tier == "SSR" ? 1.15f : d.tier == "SR" ? 0.85f : 0.5f;
        fm.SetFloat("_HoloStrength", holo);
        fm.SetFloat("_Enhance", Mathf.Clamp(d.level, 0, 10));
        fm.SetFloat("_IsXR", d.isXr ? 1f : 0f);
        fm.SetFloat("_IsMR", d.tier == "MR" ? 1f : 0f);
        fm.SetTexture("_MainTex", texCardCrest);
        fm.SetFloat("_HasTex", 1f);
        rig.frontMat = fm;
        rig.frontRend = front.GetComponent<MeshRenderer>();
        rig.frontRend.sharedMaterial = fm;

        if (!string.IsNullOrEmpty(d.img)) StartCoroutine(LoadCardTexture(d.img, fm));

        // Back plate (seen when face-down!)
        var back = GameObject.CreatePrimitive(PrimitiveType.Quad);
        Destroy(back.GetComponent<Collider>());
        back.transform.SetParent(root.transform, false);
        back.transform.localPosition = new Vector3(0f, 0f, 0.042f);
        back.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
        back.transform.localScale = new Vector3(1.56f, 2.24f, 1f);
        var bm = new Material(matHoloBase);
        bm.SetColor("_BaseColor", new Color(0.06f, 0.10f, 0.22f));
        bm.SetColor("_TierColor", tCol);
        bm.SetFloat("_HoloStrength", 0.55f);
        bm.SetTexture("_MainTex", texCardCrest);
        bm.SetFloat("_HasTex", 1f);
        back.GetComponent<MeshRenderer>().sharedMaterial = bm;

        // Crisp 3D Tier + Enhance Level badges (ASCII-safe with LegacyRuntime.ttf)
        rig.tierText = Create3DLabel("TierTxt", root.transform, new Vector3(-0.62f, 0.94f, -0.052f), d.tier + (d.isXr ? " XR" : ""), 0.14f, Color.white, TextAnchor.UpperLeft);
        string lvLabel = d.level > 0 ? $"+{d.level}" : "";
        rig.lvText = Create3DLabel("LvTxt", root.transform, new Vector3(0.62f, 0.94f, -0.052f), lvLabel, 0.14f, new Color(1f, 0.88f, 0.28f), TextAnchor.UpperRight);

        // Orbiting halo rings for high tiers / XR / +7+ enhance
        if (d.tier == "MR" || d.tier == "LR" || d.tier == "UR" || d.isXr || d.level >= 5)
        {
            var r1 = CreateRingMesh("CardHalo1", 1.48f, 0.024f, tCol);
            r1.SetParent(root.transform, false);
            r1.localPosition = new Vector3(0f, 0f, 0.14f);
            rig.haloRing1 = r1.gameObject;
        }
        if (d.tier == "MR" || d.isXr || d.level >= 9)
        {
            var r2 = CreateRingMesh("CardHalo2", 1.75f, 0.022f, new Color(1f, 0.86f, 0.25f, 0.9f));
            r2.SetParent(root.transform, false);
            r2.localPosition = new Vector3(0f, 0f, 0.22f);
            rig.haloRing2 = r2.gameObject;
        }

        // Light pillar behind MR / LR
        if (d.tier == "MR" || d.tier == "LR")
        {
            var pillar = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(pillar.GetComponent<Collider>());
            pillar.transform.SetParent(root.transform, false);
            pillar.transform.localPosition = new Vector3(0f, 0.4f, 0.5f);
            pillar.transform.localScale = new Vector3(d.tier == "MR" ? 1.55f : 1.05f, 5.5f, 0.25f);
            var pMat = new Material(matBeamAdd);
            SetBeamColor(pMat, new Color(tCol.r, tCol.g, tCol.b, d.tier == "MR" ? 0.30f : 0.18f));
            pillar.GetComponent<MeshRenderer>().sharedMaterial = pMat;
            rig.beamPillar = pillar;
        }

        // Continuous particle aura for >= +4강 or SSR+
        if (d.level >= 4 || d.tier == "MR" || d.tier == "LR" || d.tier == "UR")
        {
            var ps = CreateBurstPS("CardAura", 12 + d.level * 3, 0.07f + d.level * 0.005f, 1.4f, true);
            ps.transform.SetParent(root.transform, false);
            var sh = ps.shape;
            sh.shapeType = ParticleSystemShapeType.Box;
            sh.scale = new Vector3(1.7f, 2.3f, 0.15f);
            SetBeamColor(ps.GetComponent<ParticleSystemRenderer>().sharedMaterial, tCol);
            ps.Play();
            rig.auraFx = ps;
        }

        return rig;
    }

    TextMesh Create3DLabel(string name, Transform parent, Vector3 localPos, string txt, float charSize, Color col, TextAnchor anchor)
    {
        var go = new GameObject(name);
        go.transform.SetParent(parent, false);
        go.transform.localPosition = localPos;
        var tm = go.AddComponent<TextMesh>();
        tm.font = uiFont;
        tm.fontSize = 48;
        tm.characterSize = charSize * 0.22f;
        tm.anchor = anchor;
        tm.fontStyle = FontStyle.Bold;
        tm.color = col;
        tm.text = txt ?? "";
        var mr = go.GetComponent<MeshRenderer>();
        if (uiFont && uiFont.material) mr.sharedMaterial = uiFont.material;
        return tm;
    }

    IEnumerator LoadCardTexture(string url, Material targetMat)
    {
        if (texCache.TryGetValue(url, out var cached))
        {
            if (targetMat && cached) { targetMat.SetTexture("_MainTex", cached); targetMat.SetFloat("_HasTex", 1f); }
            yield break;
        }
        using var req = UnityWebRequestTexture.GetTexture(url);
        yield return req.SendWebRequest();
        if (req.result == UnityWebRequest.Result.Success)
        {
            var tex = DownloadHandlerTexture.GetContent(req);
            if (tex != null)
            {
                tex.wrapMode = TextureWrapMode.Clamp;
                texCache[url] = tex;
                if (targetMat) { targetMat.SetTexture("_MainTex", tex); targetMat.SetFloat("_HasTex", 1f); }
            }
        }
    }

    // ================= JS BRIDGE COMMANDS =================

    public void JsShowcase(string json)
    {
        var d = JsonConvert.DeserializeObject<YchaCardPayload>(json);
        if (d == null) return;
        ClearStageObjects();
        mode = StageMode.Showcase;
        camScrollX = 0f;
        heroLight.color = TierColor(d.tier, d.color);
        heroRig = CreateCardRig(d, 0);
        heroRig.targetPos = new Vector3(0f, 0.08f, 0f);
        heroRig.targetRot = Quaternion.identity;
        heroRig.root.transform.position = new Vector3(0f, 0.6f, 0f);
        heroRig.root.transform.localScale = Vector3.one * 0.72f;
        TriggerBurst(Vector3.zero, heroLight.color, 45, 3.5f);
    }

    public void JsOpenPack(string json)
    {
        var p = JsonConvert.DeserializeObject<YchaPackPayload>(json);
        if (p == null || p.cards == null || p.cards.Count == 0) return;
        ClearStageObjects();
        mode = StageMode.PackSealed;
        packCardPayloads = p.cards;
        packFlipped = new bool[p.cards.Count];
        packPage = 0;

        if (!ColorUtility.TryParseHtmlString(p.packAccent, out packAccentCol))
            packAccentCol = new Color(0.15f, 0.85f, 1f);
        heroLight.color = packAccentCol;

        // Build 3D metallic booster pack
        packRoot = new GameObject("BoosterPack3D");
        var body = GameObject.CreatePrimitive(PrimitiveType.Cube);
        body.transform.SetParent(packRoot.transform, false);
        body.transform.localScale = new Vector3(1.85f, 2.35f, 0.24f);
        packBodyMat = new Material(matHoloBase);
        packBodyMat.SetColor("_BaseColor", packAccentCol * 0.65f);
        packBodyMat.SetColor("_TierColor", packAccentCol);
        packBodyMat.SetFloat("_HoloStrength", 1.35f);
        packBodyMat.SetTexture("_MainTex", texCardCrest);
        packBodyMat.SetFloat("_HasTex", 1f);
        body.GetComponent<MeshRenderer>().sharedMaterial = packBodyMat;
        Destroy(body.GetComponent<Collider>());

        var col = packRoot.AddComponent<BoxCollider>();
        col.size = new Vector3(2.0f, 2.9f, 0.4f);

        // Top tear strip
        packTopLid = GameObject.CreatePrimitive(PrimitiveType.Cube);
        Destroy(packTopLid.GetComponent<Collider>());
        packTopLid.transform.SetParent(packRoot.transform, false);
        packTopLid.transform.localPosition = new Vector3(0f, 1.32f, 0f);
        packTopLid.transform.localScale = new Vector3(1.88f, 0.26f, 0.25f);
        var lidMat = new Material(matRimGlow);
        lidMat.color = Color.white;
        lidMat.SetColor("_EmissionColor", packAccentCol * 1.4f);
        packTopLid.GetComponent<MeshRenderer>().sharedMaterial = lidMat;

        var lbl = Create3DLabel("PackTag", packRoot.transform, new Vector3(0f, 0f, -0.15f), "YCHA PACK", 0.22f, Color.white, TextAnchor.MiddleCenter);
        lbl.fontSize = 42;

        Emit("pack_ready", new { count = packCardPayloads.Count });
    }

    public void JsTearPack(string _unused)
    {
        if (mode == StageMode.PackSealed) StartCoroutine(CoTearAndSpread());
    }

    IEnumerator CoTearAndSpread()
    {
        mode = StageMode.PackReveal;
        ShakeCamera(0.14f, 0.45f);
        TriggerBurst(new Vector3(0f, 1.25f, -0.2f), Color.white, 90, 5.5f);

        // Tear off top lid
        float t = 0f;
        while (t < 0.38f && packTopLid)
        {
            t += Time.deltaTime;
            packTopLid.transform.position += new Vector3(2.5f * Time.deltaTime, 4.2f * Time.deltaTime, -1f * Time.deltaTime);
            packTopLid.transform.Rotate(0f, 0f, -380f * Time.deltaTime);
            yield return null;
        }

        // Explosion burst
        TriggerBurst(Vector3.zero, packAccentCol, 140, 6.2f);
        ShakeCamera(0.22f, 0.35f);
        if (packRoot) Destroy(packRoot);

        // Spawn fanned 3D cards face-down!
        int showCount = packCardPayloads.Count;
        for (int i = 0; i < showCount; i++)
        {
            var rig = CreateCardRig(packCardPayloads[i], i);
            rig.root.transform.position = Vector3.zero;
            rig.root.transform.rotation = Quaternion.Euler(0f, 180f, 0f);
            rig.root.transform.localScale = Vector3.one * 0.2f;
            packCards.Add(rig);
        }
        LayoutPackPage(0);
    }

    void LayoutPackPage(int page)
    {
        packPage = page;
        camScrollX = 0f;
        int perPage = 5;
        int start = page * perPage;
        for (int i = 0; i < packCards.Count; i++)
        {
            var rig = packCards[i];
            int local = i - start;
            if (local >= 0 && local < perPage)
            {
                int inPage = Mathf.Min(perPage, packCards.Count - start);
                float spacing = inPage <= 3 ? 1.95f : 1.48f;
                float x = (local - (inPage - 1) * 0.5f) * spacing;
                float scale = inPage <= 3 ? 0.92f : 0.72f;
                rig.root.SetActive(true);
                rig.targetPos = new Vector3(x, 0.08f, Mathf.Abs(local - (inPage - 1) * 0.5f) * 0.18f);
                rig.targetScale = Vector3.one * scale;
                rig.targetRot = packFlipped[i] ? Quaternion.identity : Quaternion.Euler(0f, 180f, 0f);
            }
            else
            {
                rig.root.SetActive(false);
            }
        }
    }

    float VisibleHalfWidth()
    {
        if (!mainCam) return 3.2f;
        float halfH = Mathf.Abs(camBasePos.z) * Mathf.Tan(mainCam.fieldOfView * 0.5f * Mathf.Deg2Rad);
        return halfH * mainCam.aspect;
    }

    float GetMaxScrollX()
    {
        if (mode != StageMode.PackReveal || packCards.Count == 0) return 0f;
        float maxCardX = 0f;
        foreach (var c in packCards)
        {
            if (c.root && c.root.activeInHierarchy)
                maxCardX = Mathf.Max(maxCardX, Mathf.Abs(c.targetPos.x) + c.targetScale.x * 0.92f);
        }
        return Mathf.Max(0f, maxCardX - VisibleHalfWidth() + 0.25f);
    }

    public void JsScrollPack(string deltaStr)
    {
        if (mode != StageMode.PackReveal) return;
        if (float.TryParse(deltaStr, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out float d))
        {
            float maxS = GetMaxScrollX();
            camScrollX = Mathf.Clamp(camScrollX + d, -maxS, maxS);
        }
    }

    public void JsFocusPackCard(string idxStr)
    {
        if (mode != StageMode.PackReveal) return;
        if (int.TryParse(idxStr, out int idx) && idx >= 0 && idx < packCards.Count)
        {
            int targetPage = idx / 5;
            if (targetPage != packPage) LayoutPackPage(targetPage);
            float maxS = GetMaxScrollX();
            camScrollX = Mathf.Clamp(packCards[idx].targetPos.x, -maxS, maxS);
            if (!packFlipped[idx]) FlipCardAt(idx);
        }
    }

    public void JsPackPage(string pageStr)
    {
        if (int.TryParse(pageStr, out int p))
        {
            int maxP = Mathf.Max(0, (packCards.Count - 1) / 5);
            LayoutPackPage(Mathf.Clamp(p, 0, maxP));
        }
    }

    public void JsFlipAll(string _unused)
    {
        if (mode != StageMode.PackReveal) return;
        StartCoroutine(CoFlipAll());
    }

    IEnumerator CoFlipAll()
    {
        int start = packPage * 5;
        int end = Mathf.Min(packCards.Count, start + 5);
        for (int i = 0; i < packCards.Count; i++)
        {
            bool visible = i >= start && i < end;
            FlipCardAt(i);
            if (visible) yield return new WaitForSeconds(0.11f);
        }
    }

    void FlipCardAt(int idx)
    {
        if (idx < 0 || idx >= packCards.Count || packFlipped[idx]) return;
        packFlipped[idx] = true;
        var rig = packCards[idx];
        rig.targetRot = Quaternion.identity;
        var col = TierColor(rig.data.tier, rig.data.color);
        bool high = rig.data.tier == "LR" || rig.data.tier == "UR" || rig.data.tier == "SSR" || rig.data.justXr;
        if (rig.root.activeInHierarchy)
        {
            TriggerBurst(rig.targetPos, col, high ? 85 : 30, high ? 5.2f : 2.8f);
            if (rig.data.tier == "LR" || rig.data.tier == "UR")
            {
                ShakeCamera(0.20f, 0.38f);
                heroLight.color = col;
            }
        }
        Emit("card_flipped", new { index = idx, tier = rig.data.tier, id = rig.data.id, allFlipped = Array.TrueForAll(packFlipped, x => x) });
    }

    public void JsEnhance(string json)
    {
        var req = JsonConvert.DeserializeObject<YchaEnhancePayload>(json);
        if (req == null || req.card == null) return;
        ClearStageObjects();
        mode = StageMode.Enhance;
        StartCoroutine(CoEnhanceSequence(req));
    }

    IEnumerator CoEnhanceSequence(YchaEnhancePayload req)
    {
        var cardData = req.card;
        cardData.level = req.prevLevel;
        heroRig = CreateCardRig(cardData, 0);
        heroRig.targetPos = new Vector3(0f, 0.15f, 0f);
        heroRig.targetRot = Quaternion.identity;
        heroRig.root.transform.position = heroRig.targetPos;

        Color gold = new Color(1f, 0.85f, 0.25f);
        heroLight.color = gold;

        // Converging energy beams
        for (int b = 0; b < 4; b++)
        {
            var beam = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(beam.GetComponent<Collider>());
            float ang = b * 90f * Mathf.Deg2Rad;
            beam.transform.position = new Vector3(Mathf.Cos(ang) * 2.2f, 0.15f, Mathf.Sin(ang) * 1.2f);
            beam.transform.LookAt(heroRig.targetPos);
            beam.transform.Rotate(90f, 0f, 0f);
            beam.transform.localScale = new Vector3(0.08f, 1.4f, 0.08f);
            var bm = new Material(matBeamAdd);
            SetBeamColor(bm, new Color(0.25f, 0.9f, 1f, 0.7f));
            beam.GetComponent<MeshRenderer>().sharedMaterial = bm;
            tempFxObjs.Add(beam);
        }

        float charge = 0f;
        while (charge < 1.05f)
        {
            charge += Time.deltaTime;
            float p = charge / 1.05f;
            pedestalRing1.Rotate(0f, 0f, 420f * Time.deltaTime);
            pedestalRing2.Rotate(0f, 0f, -520f * Time.deltaTime);
            heroRig.targetPos = new Vector3(0f, 0.15f + p * 0.25f, 0f);
            heroRig.targetScale = Vector3.one * (1f + p * 0.12f);
            ShakeCamera(0.03f * p, 0.08f);
            yield return null;
        }

        foreach (var o in tempFxObjs) if (o) Destroy(o);
        tempFxObjs.Clear();

        // Thunderbolt strike!
        var strike = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        Destroy(strike.GetComponent<Collider>());
        strike.transform.position = new Vector3(0f, 2.5f, -0.1f);
        strike.transform.localScale = new Vector3(0.7f, 4.5f, 0.7f);
        var sm = new Material(matBeamAdd);
        SetBeamColor(sm, req.success ? gold : new Color(1f, 0.25f, 0.35f, 0.85f));
        strike.GetComponent<MeshRenderer>().sharedMaterial = sm;
        tempFxObjs.Add(strike);

        ShakeCamera(req.success ? 0.32f : 0.18f, 0.45f);
        TriggerBurst(heroRig.targetPos, req.success ? gold : new Color(1f, 0.3f, 0.3f), req.success ? 150 : 65, req.success ? 6.5f : 3.8f);

        // Apply new enhance state visually
        cardData.level = req.newLevel;
        heroRig.frontMat.SetFloat("_Enhance", req.newLevel);
        if (heroRig.lvText) heroRig.lvText.text = req.newLevel > 0 ? $"+{req.newLevel}" : "";
        heroLight.color = req.success ? gold : new Color(0.95f, 0.25f, 0.35f);
        heroRig.targetPos = new Vector3(0f, 0.08f, 0f);
        heroRig.targetScale = Vector3.one;

        yield return new WaitForSeconds(0.28f);
        if (strike) Destroy(strike);
        Emit("enhance_done", new { success = req.success, newLevel = req.newLevel, id = cardData.id });
    }

    public void JsFuse(string json)
    {
        var req = JsonConvert.DeserializeObject<YchaFusePayload>(json);
        if (req == null || req.resultCard == null) return;
        ClearStageObjects();
        mode = StageMode.Fuse;
        StartCoroutine(CoFuseSequence(req));
    }

    IEnumerator CoFuseSequence(YchaFusePayload req)
    {
        var mats = req.materials ?? new List<YchaCardPayload>();
        var orbitRigs = new List<CardRig>();
        int n = Mathf.Max(1, mats.Count);
        for (int i = 0; i < mats.Count; i++)
        {
            var r = CreateCardRig(mats[i], i);
            r.root.transform.localScale = Vector3.one * 0.56f;
            tempFxObjs.Add(r.root);
            orbitRigs.Add(r);
        }

        Color resCol = TierColor(req.resultCard.tier, req.resultCard.color);
        heroLight.color = resCol;

        float dur = 1.45f;
        float t = 0f;
        while (t < dur)
        {
            t += Time.deltaTime;
            float p = Mathf.Clamp01(t / dur);
            float rad = Mathf.Lerp(2.35f, 0.05f, p * p);
            float spin = p * p * 12f;
            for (int i = 0; i < orbitRigs.Count; i++)
            {
                float a = spin + (i / (float)n) * Mathf.PI * 2f;
                orbitRigs[i].root.transform.position = new Vector3(Mathf.Cos(a) * rad, Mathf.Sin(a) * rad * 0.55f + 0.1f, Mathf.Sin(a) * 0.5f);
                orbitRigs[i].root.transform.localScale = Vector3.one * Mathf.Lerp(0.56f, 0.14f, p);
            }
            if (UnityEngine.Random.value < 0.45f) TriggerBurst(Vector3.zero, resCol, 8, 2.2f);
            ShakeCamera(0.05f * p, 0.08f);
            yield return null;
        }

        foreach (var o in tempFxObjs) if (o) Destroy(o);
        tempFxObjs.Clear();

        // Supernova explosion & reveal Mythic / Tier-Up card!
        ShakeCamera(0.40f, 0.55f);
        TriggerBurst(Vector3.zero, resCol, 200, 7.2f);
        TriggerBurst(Vector3.zero, Color.white, 90, 5.5f);

        heroRig = CreateCardRig(req.resultCard, 0);
        heroRig.root.transform.position = new Vector3(0f, 1.4f, 0f);
        heroRig.root.transform.localScale = Vector3.one * 0.25f;
        heroRig.targetPos = new Vector3(0f, 0.08f, 0f);
        heroRig.targetRot = Quaternion.identity;
        heroRig.targetScale = Vector3.one;

        yield return new WaitForSeconds(0.45f);
        Emit("fuse_done", new { mode = req.mode, id = req.resultCard.id, tier = req.resultCard.tier });
    }

    void Update()
    {
        if (pedestalRing1) pedestalRing1.Rotate(0f, 0f, 18f * Time.deltaTime);
        if (pedestalRing2) pedestalRing2.Rotate(0f, 0f, -24f * Time.deltaTime);

        // Camera shake + horizontal mobile scroll in PackReveal
        if (mainCam)
        {
            float maxS = GetMaxScrollX();
            camScrollX = mode == StageMode.PackReveal ? Mathf.Clamp(camScrollX, -maxS, maxS) : 0f;
            Vector3 desiredCam = new Vector3(camBasePos.x + camScrollX, camBasePos.y, camBasePos.z);
            if (shakeTime > 0f)
            {
                shakeTime -= Time.deltaTime;
                mainCam.transform.position = desiredCam + (Vector3)UnityEngine.Random.insideUnitCircle * shakeMag;
                if (shakeTime <= 0f) { shakeMag = 0f; mainCam.transform.position = desiredCam; }
            }
            else
            {
                mainCam.transform.position = Vector3.Lerp(mainCam.transform.position, desiredCam, Time.deltaTime * 11f);
            }
        }

        // Pointer drag / click interaction
        HandlePointer();

        // Animate hero showcase card
        if (heroRig != null && heroRig.root)
        {
            float bob = Mathf.Sin(Time.time * 2.1f) * 0.06f;
            heroRig.root.transform.position = Vector3.Lerp(heroRig.root.transform.position, heroRig.targetPos + new Vector3(0f, bob, 0f), Time.deltaTime * 9f);
            heroRig.root.transform.localScale = Vector3.Lerp(heroRig.root.transform.localScale, heroRig.targetScale, Time.deltaTime * 9f);

            if (!dragging)
            {
                targetTiltX = Mathf.Lerp(targetTiltX, Mathf.Sin(Time.time * 1.4f) * 6f, Time.deltaTime * 4f);
                targetTiltY = Mathf.Lerp(targetTiltY, Mathf.Cos(Time.time * 1.1f) * 14f, Time.deltaTime * 3.5f);
                rotVelY = Mathf.Lerp(rotVelY, 0f, Time.deltaTime * 5f);
            }
            var q = Quaternion.Euler(targetTiltX, targetTiltY, 0f);
            heroRig.root.transform.rotation = Quaternion.Slerp(heroRig.root.transform.rotation, q, Time.deltaTime * 11f);
            SpinHalos(heroRig);
        }

        // Animate sealed pack
        if (mode == StageMode.PackSealed && packRoot)
        {
            packRoot.transform.position = new Vector3(0f, Mathf.Sin(Time.time * 3.2f) * 0.08f, 0f);
            packRoot.transform.rotation = Quaternion.Euler(0f, Mathf.Sin(Time.time * 2.1f) * 14f, Mathf.Sin(Time.time * 5f) * 2.5f);
        }

        // Animate pack reveal cards
        if (mode == StageMode.PackReveal)
        {
            foreach (var r in packCards)
            {
                if (!r.root || !r.root.activeInHierarchy) continue;
                float bob = Mathf.Sin(Time.time * 2.3f + r.index * 0.7f) * 0.04f;
                r.root.transform.position = Vector3.Lerp(r.root.transform.position, r.targetPos + new Vector3(0f, bob, 0f), Time.deltaTime * 10f);
                r.root.transform.rotation = Quaternion.Slerp(r.root.transform.rotation, r.targetRot, Time.deltaTime * 10f);
                r.root.transform.localScale = Vector3.Lerp(r.root.transform.localScale, r.targetScale, Time.deltaTime * 10f);
                SpinHalos(r);
            }
        }
    }

    void SpinHalos(CardRig r)
    {
        if (r.haloRing1) r.haloRing1.transform.Rotate(0f, 0f, 48f * Time.deltaTime);
        if (r.haloRing2) r.haloRing2.transform.Rotate(0f, 0f, -64f * Time.deltaTime);
    }

    void HandlePointer()
    {
        if (Input.GetMouseButtonDown(0))
        {
            dragging = true;
            lastPtr = Input.mousePosition;
            dragAccum = 0f;
        }
        else if (Input.GetMouseButton(0) && dragging)
        {
            Vector2 cur = Input.mousePosition;
            Vector2 d = cur - lastPtr;
            lastPtr = cur;
            dragAccum += d.magnitude;

            if (mode == StageMode.Showcase)
            {
                targetTiltY = Mathf.Clamp(targetTiltY - d.x * 0.35f, -180f, 180f);
                targetTiltX = Mathf.Clamp(targetTiltX + d.y * 0.28f, -35f, 35f);
            }
            else if (mode == StageMode.PackReveal)
            {
                float unitsPerPx = (VisibleHalfWidth() * 2f) / Mathf.Max(200f, Screen.width);
                float maxS = GetMaxScrollX();
                camScrollX = Mathf.Clamp(camScrollX - d.x * unitsPerPx * 1.15f, -maxS, maxS);
            }
            else if (mode == StageMode.PackSealed && dragAccum > 45f)
            {
                JsTearPack("");
                dragging = false;
            }
        }
        else if (Input.GetMouseButtonUp(0))
        {
            bool wasTap = dragging && dragAccum < 16f;
            dragging = false;
            if (wasTap && mainCam)
            {
                Ray ray = mainCam.ScreenPointToRay(Input.mousePosition);
                if (Physics.Raycast(ray, out var hit, 30f))
                {
                    if (mode == StageMode.PackSealed && hit.collider.gameObject == packRoot)
                    {
                        JsTearPack("");
                        return;
                    }
                    if (mode == StageMode.PackReveal)
                    {
                        var found = packCards.Find(c => c.root == hit.collider.gameObject);
                        if (found != null)
                        {
                            if (!packFlipped[found.index]) FlipCardAt(found.index);
                            else Emit("card_inspect", found.data);
                        }
                    }
                }
            }
        }
    }
}
