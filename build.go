package main

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
)

type Post struct{ Title, Path, Source, Date string }

func main() {
	posts := []Post{}
	seen := map[string]bool{}
	err := filepath.WalkDir("posts", func(path string, d fs.DirEntry, e error) error {
		if e != nil {
			return e
		}
		if !d.Type().IsRegular() || !strings.HasSuffix(path, ".ispr") {
			return nil
		}
		if out, err := exec.Command("./.validate", path).CombinedOutput(); err != nil {
			return fmt.Errorf("%s %s", path, out)
		}
		b, e := os.ReadFile(path)
		if e != nil {
			return e
		}
		title := strings.TrimSuffix(d.Name(), ".ispr")
		if strings.HasPrefix(string(b), "---\n") {
			for _, l := range strings.Split(strings.SplitN(string(b), "\n---", 2)[0], "\n") {
				if strings.HasPrefix(l, "title:") {
					title = strings.TrimSpace(l[6:])
				}
			}
		}
		if title == "" || seen[title] {
			return fmt.Errorf("invalid or duplicate title %s", title)
		}
		seen[title] = true
		date, _ := exec.Command("git", "log", "-1", "--format=%cI", "--", path).Output()
		posts = append(posts, Post{title, path, string(b), strings.TrimSpace(string(date))})
		return nil
	})
	if err != nil {
		panic(err)
	}
	sort.SliceStable(posts, func(i, j int) bool { return posts[i].Date > posts[j].Date })
	if err := os.MkdirAll("public", 0755); err != nil {
		panic(err)
	}
	b, _ := json.Marshal(posts)
	if err := os.WriteFile("public/posts.json", b, 0644); err != nil {
		panic(err)
	}
}
