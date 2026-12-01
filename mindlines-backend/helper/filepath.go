package helper

import (
	"os"
	"path/filepath"
)

// getProjectRoot walks up from the working directory looking for the module's
// go.mod. The release container image ships no go.mod -- there the content
// folder sits next to the binary, so the lookup falls back to the working
// directory.
func getProjectRoot() string {
	wd, err := os.Getwd()
	if err != nil {
		panic(err)
	}

	dir := wd
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			return dir
		}

		// Move up one directory
		parent := filepath.Dir(dir)
		if parent == dir {
			// Reached the root of the filesystem without finding go.mod
			return wd
		}
		dir = parent
	}
}

func GetFilePath(relativePath string) string {
	return filepath.Join(getProjectRoot(), relativePath)
}
