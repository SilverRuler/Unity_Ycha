Shader "Ycha/HoloCard"
{
    Properties
    {
        _MainTex ("Card Art", 2D) = "white" {}
        _HasTex ("Has Texture", Float) = 0
        _BaseColor ("Base Color", Color) = (0.12, 0.16, 0.28, 1)
        _TierColor ("Tier Accent", Color) = (0.2, 0.85, 1.0, 1)
        _HoloStrength ("Holo Strength", Range(0, 2.5)) = 0.85
        _Enhance ("Enhance Level (0..10)", Range(0, 10)) = 0
        _IsXR ("Is XR (0/1)", Float) = 0
        _IsMR ("Is MR (0/1)", Float) = 0
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        LOD 100

        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            struct appdata
            {
                float4 vertex : POSITION;
                float3 normal : NORMAL;
                float2 uv : TEXCOORD0;
            };

            struct v2f
            {
                float4 pos : SV_POSITION;
                float2 uv : TEXCOORD0;
                float3 worldNormal : TEXCOORD1;
                float3 worldPos : TEXCOORD2;
            };

            sampler2D _MainTex;
            float4 _MainTex_ST;
            float _HasTex;
            fixed4 _BaseColor;
            fixed4 _TierColor;
            float _HoloStrength;
            float _Enhance;
            float _IsXR;
            float _IsMR;

            float hash21(float2 p)
            {
                p = frac(p * float2(123.34, 456.21));
                p += dot(p, p + 45.32);
                return frac(p.x * p.y);
            }

            float3 spectrum(float x)
            {
                float3 c = float3(
                    0.5 + 0.5 * cos(6.2831 * (x + 0.0)),
                    0.5 + 0.5 * cos(6.2831 * (x + 0.33)),
                    0.5 + 0.5 * cos(6.2831 * (x + 0.67))
                );
                return c;
            }

            v2f vert(appdata v)
            {
                v2f o;
                o.pos = UnityObjectToClipPos(v.vertex);
                o.uv = TRANSFORM_TEX(v.uv, _MainTex);
                o.worldNormal = UnityObjectToWorldNormal(v.normal);
                o.worldPos = mul(unity_ObjectToWorld, v.vertex).xyz;
                return o;
            }

            fixed4 frag(v2f i) : SV_Target
            {
                float3 N = normalize(i.worldNormal);
                float3 V = normalize(_WorldSpaceCameraPos - i.worldPos);
                float ndotv = saturate(dot(N, V));
                float fresnel = pow(1.0 - ndotv, 2.2);

                // Base card background gradient
                float grad = saturate(1.0 - i.uv.y * 0.85);
                fixed3 bg = lerp(_BaseColor.rgb * 0.45, _BaseColor.rgb * 1.15, grad);
                if (_IsXR > 0.5)
                {
                    bg = lerp(float3(0.03, 0.03, 0.05), float3(0.14, 0.11, 0.03), grad);
                }
                if (_IsMR > 0.5)
                {
                    float nebula = sin(i.uv.x * 7.0 + _Time.y * 1.4) * cos(i.uv.y * 6.0 - _Time.y * 1.1);
                    bg = lerp(float3(0.08, 0.04, 0.18), float3(0.28, 0.09, 0.34), saturate(nebula * 0.5 + 0.5));
                }

                fixed3 col = bg;
                if (_HasTex > 0.5)
                {
                    fixed4 tex = tex2D(_MainTex, i.uv);
                    col = lerp(bg, tex.rgb, tex.a);
                }

                // View-reactive rainbow diffraction
                float viewShift = dot(V.xy, float2(1.7, -1.2)) + _Time.y * 0.25;
                float diag = i.uv.x * 1.3 + i.uv.y * 1.9 + viewShift;
                float3 rain = spectrum(diag);
                col += rain * (_HoloStrength * (0.14 + 0.35 * fresnel));

                // Sweeping laser beam across card face
                float beamPos = frac(_Time.y * 0.42);
                float beamDist = abs((i.uv.x * 0.7 + i.uv.y * 0.5) - beamPos * 1.5 + 0.25);
                float beam = smoothstep(0.08, 0.0, beamDist);
                col += _TierColor.rgb * beam * (0.35 + _HoloStrength * 0.28);

                // Starfield glitter speckles
                float2 grid = floor(i.uv * float2(22.0, 30.0));
                float h = hash21(grid);
                float blink = pow(saturate(sin(_Time.y * 4.5 + h * 40.0) * 0.5 + 0.5), 10.0);
                float star = step(0.87, h) * blink * _HoloStrength;
                col += (float3(1.0, 0.96, 0.85) + rain * 0.5) * star * 0.85;

                // Enhancement aura (+1 ~ +10)
                float enhNorm = saturate(_Enhance / 10.0);
                float pulse = 0.75 + 0.25 * sin(_Time.y * (3.0 + _Enhance * 0.6));
                float edgeMask = smoothstep(0.42, 0.5, max(abs(i.uv.x - 0.5), abs(i.uv.y - 0.5)));
                fixed3 enhColor = lerp(_TierColor.rgb, float3(1.0, 0.82, 0.22), enhNorm);
                col += enhColor * fresnel * (0.45 + enhNorm * 1.35) * pulse;
                col += enhColor * edgeMask * (0.35 + enhNorm * 1.2);

                return fixed4(saturate(col), 1.0);
            }
            ENDCG
        }
    }
}
