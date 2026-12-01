package scene

import (
	"encoding/json"
	"errors"
	"fmt"
	"github.com/fredericobormann/mindlines-web/mindlines-backend/helper"
	"github.com/open-spaced-repetition/go-fsrs/v3"
	"log"
	"os"
	"path/filepath"
	"time"
)

type Service struct {
	fsrs fsrs.FSRS
}

// ErrLineIndexOutOfRange is returned when a line index does not address a line
// of the requested scene.
var ErrLineIndexOutOfRange = errors.New("line index out of range")

// ErrInvalidRating is returned for ratings outside the FSRS range 1 (again) to
// 4 (easy). The scheduling map returned by Repeat only holds those four keys,
// so indexing it with anything else yields a zero card and would silently wipe
// the learning progress of that line.
var ErrInvalidRating = errors.New("invalid rating")

// checkLineIndex guards every write against an index outside the scene, which
// would otherwise panic on the slice access.
func checkLineIndex(index int, scene Scene, sceneNumber uint8) error {
	if index < 0 || index >= len(scene.Content) {
		return fmt.Errorf("%w: %d, scene %d has %d lines", ErrLineIndexOutOfRange, index, sceneNumber, len(scene.Content))
	}
	return nil
}

func (s *Service) GetAll() ([]MetaScene, error) {
	file, err := os.ReadFile(helper.GetFilePath("content/scenelist.json"))
	if err != nil {
		return []MetaScene{}, err
	}

	scenes, err := helper.Unmarshal[[]MetaScene](file)
	if err != nil {
		return []MetaScene{}, err
	}
	return *scenes, nil
}

func (s *Service) GetByIndex(index uint8) (Scene, error) {
	file, err := os.ReadFile(helper.GetFilePath(fmt.Sprintf("content/scenefiles/scene%d.json", index)))
	if err != nil {
		return Scene{}, err
	}
	scene, err := helper.Unmarshal[Scene](file)
	if err != nil {
		return Scene{}, err
	}

	return *scene, nil
}

func (s *Service) UpdateLine(index int, line Line, sceneNumber uint8) (Scene, error) {
	scene, err := s.GetByIndex(sceneNumber)
	if err != nil {
		return Scene{}, err
	}

	if err = checkLineIndex(index, scene, sceneNumber); err != nil {
		return Scene{}, err
	}

	scene.Content[index] = line
	err = s.SaveScene(scene, sceneNumber)
	if err != nil {
		return Scene{}, err
	}
	return scene, nil
}

func (s *Service) SaveScene(scene Scene, sceneNumber uint8) error {
	var err error
	res, err := json.Marshal(scene)
	if err != nil {
		return err
	}

	path := helper.GetFilePath(fmt.Sprintf("content/scenefiles/scene%d.json", sceneNumber))
	log.Printf("%s", path)
	if err = os.MkdirAll(filepath.Dir(path), 0770); err != nil {
		return err
	}
	file, err := os.Create(path)
	if err != nil {
		log.Printf("cannot create file %v", err)
		return err
	}
	defer func(file *os.File) {
		err = file.Close()
	}(file)

	_, err = file.Write(res)
	if err != nil {
		log.Printf("cannot write scene file %v", err)
	}

	return err
}

func (s *Service) LearnLine(index int, rating fsrs.Rating, sceneNumber uint8) (Scene, error) {
	if rating < fsrs.Again || rating > fsrs.Easy {
		return Scene{}, fmt.Errorf("%w: %d, expected %d (again) to %d (easy)", ErrInvalidRating, rating, fsrs.Again, fsrs.Easy)
	}

	scene, err := s.GetByIndex(sceneNumber)
	if err != nil {
		return Scene{}, err
	}

	if err = checkLineIndex(index, scene, sceneNumber); err != nil {
		return Scene{}, err
	}

	scene.Content[index].Card = s.fsrs.Repeat(scene.Content[index].Card, time.Now())[rating].Card
	err = s.SaveScene(scene, sceneNumber)
	if err != nil {
		return Scene{}, err
	}

	return scene, nil
}
