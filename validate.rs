use std::{env, fs};
fn main() {
    let path = env::args().nth(1).unwrap();
    let src = fs::read_to_string(&path).unwrap();
    assert!(
        src.len() < 1_000_000 && !src.contains('\0'),
        "Invalid document size or encoding"
    );
    let mut fence = false;
    for (i, line) in src.lines().enumerate() {
        if line.starts_with("```") {
            fence = !fence;
            continue;
        }
        if !fence {
            assert_eq!(
                line.matches("[[").count(),
                line.matches("]]").count(),
                "{}:{} link",
                path,
                i + 1
            );
            assert!(
                !line.to_lowercase().contains("<script"),
                "Script tag at {}:{}",
                path,
                i + 1
            );
        }
    }
    assert!(!fence, "Unclosed code block in {}", path);
}
