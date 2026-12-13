using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

/// <summary>
/// CLI WebGL 빌드:
///   Unity.exe -batchmode -quit -projectPath G:\gacha\aial-ycha-unity -executeMethod BuildScript.BuildWebGL -logFile G:\gacha\ycha_build.log
/// </summary>
public static class BuildScript
{
    const string ScenePath = "Assets/Scenes/Main.unity";
    const string MatDir = "Assets/Resources/Materials";

    [MenuItem("AIAL/Setup Ycha Scene + Materials")]
    public static void Setup()
    {
        EnsureMaterials();
        EnsureScene();
        AssetDatabase.SaveAssets();
    }

    [MenuItem("AIAL/Build Ycha WebGL")]
    public static void BuildWebGL()
    {
        Setup();

        if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.WebGL)
            EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.WebGL, BuildTarget.WebGL);

        PlayerSettings.companyName = "AIAL";
        PlayerSettings.productName = "AIAL Ycha";
        PlayerSettings.SplashScreen.show = false;
        PlayerSettings.colorSpace = ColorSpace.Linear;
        PlayerSettings.runInBackground = true;
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
        PlayerSettings.WebGL.decompressionFallback = false;
        PlayerSettings.WebGL.nameFilesAsHashes = true;
        PlayerSettings.WebGL.dataCaching = true;
        PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;
        PlayerSettings.WebGL.template = "PROJECT:Gacha";
        PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.Low);
        PlayerSettings.stripEngineCode = false;

        string outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../Builds/YchaWebGL"));
        if (Directory.Exists(outDir)) Directory.Delete(outDir, true);

        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = new[] { ScenePath },
            locationPathName = outDir,
            target = BuildTarget.WebGL,
            options = BuildOptions.None,
        });
        Debug.Log($"[YCHA] Build result: {report.summary.result}, size {report.summary.totalSize / 1024 / 1024} MB -> {outDir}");
        if (Application.isBatchMode && report.summary.result != BuildResult.Succeeded) EditorApplication.Exit(1);
    }

    static void EnsureMaterials()
    {
        Directory.CreateDirectory(MatDir);

        var holoShader = Shader.Find("Ycha/HoloCard") ?? Shader.Find("Standard");
        Make("HoloCard", holoShader, m =>
        {
            m.SetColor("_BaseColor", new Color(0.10f, 0.14f, 0.25f, 1f));
            m.SetColor("_TierColor", new Color(0.22f, 0.82f, 0.98f, 1f));
            m.SetFloat("_HoloStrength", 1.0f);
        });

        var std = Shader.Find("Standard");
        Make("DarkMetal", std, m =>
        {
            m.color = new Color(0.11f, 0.14f, 0.20f, 1f);
            m.SetFloat("_Metallic", 0.85f);
            m.SetFloat("_Glossiness", 0.78f);
        });

        Make("RimGlow", std, m =>
        {
            m.color = new Color(0.95f, 0.85f, 0.4f, 1f);
            m.SetFloat("_Metallic", 0.9f);
            m.SetFloat("_Glossiness", 0.9f);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", new Color(0.8f, 0.65f, 0.2f, 1f));
        });

        var particleShader = Shader.Find("Legacy Shaders/Particles/Additive") ?? Shader.Find("Particles/Standard Unlit") ?? Shader.Find("Unlit/Color");
        Make("AdditiveBeam", particleShader, m =>
        {
            m.color = new Color(0.25f, 0.85f, 1.0f, 0.45f);
            if (m.HasProperty("_TintColor")) m.SetColor("_TintColor", new Color(0.25f, 0.85f, 1.0f, 0.45f));
        });
    }

    static void Make(string name, Shader shader, System.Action<Material> init)
    {
        string path = $"{MatDir}/{name}.mat";
        var m = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (m == null) { m = new Material(shader); AssetDatabase.CreateAsset(m, path); }
        m.shader = shader;
        init(m);
        EditorUtility.SetDirty(m);
    }

    static void EnsureScene()
    {
        Directory.CreateDirectory("Assets/Scenes");
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        new GameObject("Game").AddComponent<YchaStage>();
        EditorSceneManager.SaveScene(scene, ScenePath);
        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
    }
}
