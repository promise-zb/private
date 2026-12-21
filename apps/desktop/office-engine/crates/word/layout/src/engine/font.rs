//! 把请求的字体落到系统里真能画出的那一档。

use cosmic_text::{FontSystem, Weight};

/// 苹方在这台系统上只有没有轮廓的界面字体，光栅画不出来。
/// 简体黑体用冬青黑体代替，汉字和拉丁字母才不会各走一套字体。
pub(super) fn family_name(fonts: &FontSystem, requested: &str) -> String {
    let requested = alias(requested);
    if has_family(fonts, requested) {
        return requested.to_string();
    }
    let fallback = match requested {
        "PingFang SC" | "PingFang TC" | "PingFang HK" | "PingFang MO" => "Hiragino Sans GB",
        "Songti SC" => "STSong",
        _ => requested,
    };
    if has_family(fonts, fallback) {
        fallback.to_string()
    } else {
        requested.to_string()
    }
}

/// Word 里的字体名落到这台机器上真有的家族。
fn alias(name: &str) -> &str {
    match name {
        "宋体" | "SimSun" | "NSimSun" | "宋体-简" => "Songti SC",
        "黑体" | "SimHei" => "Heiti SC",
        "微软雅黑" | "Microsoft YaHei" | "等线" | "DengXian" => "Hiragino Sans GB",
        "楷体" | "KaiTi" => "Kaiti SC",
        "仿宋" | "FangSong" => "STFangsong",
        other => other,
    }
}

/// 家族里没有请求的字重时，用最接近的那一档。
/// 否则缺这一档时，拉丁字母会换到另一套正好有这个字重的字体。
pub(super) fn weight_in_family(fonts: &FontSystem, family: &str, want: Weight) -> Weight {
    let mut best: Option<(u16, u16)> = None;
    for face in fonts.db().faces() {
        if !face.families.iter().any(|(name, _)| name == family) {
            continue;
        }
        let weight = face.weight.0;
        let diff = weight.abs_diff(want.0);
        let replace = match best {
            Some((best_diff, best_weight)) => {
                diff < best_diff || (diff == best_diff && weight > best_weight)
            }
            None => true,
        };
        if replace {
            best = Some((diff, weight));
        }
    }
    best.map(|(_, weight)| Weight(weight)).unwrap_or(want)
}

fn has_family(fonts: &FontSystem, family: &str) -> bool {
    fonts
        .db()
        .faces()
        .any(|face| face.families.iter().any(|(name, _)| name == family))
}

#[cfg(test)]
mod tests {
    use super::family_name;
    use cosmic_text::FontSystem;

    #[test]
    fn songti_name_maps_to_an_installed_family() {
        let fonts = FontSystem::new();
        let name = family_name(&fonts, "宋体");
        assert!(
            name == "Songti SC" || name == "STSong",
            "宋体 落到了 {name}"
        );
    }
}
