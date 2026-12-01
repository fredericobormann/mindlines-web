package scene

import (
	"errors"
	"fmt"
	"math"
	"net/http"
	"os"
	"strconv"

	"github.com/fredericobormann/mindlines-web/mindlines-backend/helper"
	"github.com/gin-gonic/gin"
	"github.com/open-spaced-repetition/go-fsrs/v3"
)

type Controller struct {
	Service Service
	FSRS    fsrs.FSRS
}

func (controller *Controller) RegisterRoutes(router *gin.RouterGroup) {
	router.GET("/scenes", controller.GetSceneList)
	router.GET("/scenes/:id", controller.GetScene)
	router.POST("/scenes/:id", controller.LearnLine)
}

// sceneIndexParam reads the scene index from the path. Scene indices are
// uint8, so the value has to be range checked before the conversion -- casting
// straight away would wrap 300 to 44 and serve a different scene.
func sceneIndexParam(c *gin.Context) (uint8, error) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		return 0, err
	}
	if id < 0 || id > math.MaxUint8 {
		return 0, fmt.Errorf("scene index out of range: %d", id)
	}
	return uint8(id), nil
}

// abortWithMappedError answers with the status matching the kind of failure:
// a bad request for anything the caller got wrong, 404 for a scene that does
// not exist and 500 only for genuine server problems.
func abortWithMappedError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrLineIndexOutOfRange), errors.Is(err, ErrInvalidRating):
		_ = c.AbortWithError(http.StatusBadRequest, err)
	case errors.Is(err, os.ErrNotExist):
		_ = c.AbortWithError(http.StatusNotFound, err)
	default:
		_ = c.AbortWithError(http.StatusInternalServerError, err)
	}
}

func (controller *Controller) GetSceneList(c *gin.Context) {
	scenes, err := controller.Service.GetAll()
	if err != nil {
		abortWithMappedError(c, err)
		return
	}

	c.JSON(http.StatusOK, helper.Map(scenes, func(el MetaScene) MetaSceneDto {
		return el.ToDto()
	}))
}

func (controller *Controller) GetScene(c *gin.Context) {
	id, err := sceneIndexParam(c)
	if err != nil {
		_ = c.AbortWithError(http.StatusBadRequest, err)
		return
	}

	scene, err := controller.Service.GetByIndex(id)
	if err != nil {
		abortWithMappedError(c, err)
		return
	}

	c.JSON(http.StatusOK, scene.ToDto(controller.FSRS))
}

func (controller *Controller) LearnLine(c *gin.Context) {
	id, err := sceneIndexParam(c)
	if err != nil {
		_ = c.AbortWithError(http.StatusBadRequest, err)
		return
	}

	index, err := strconv.Atoi(c.Query("lineIndex"))
	if err != nil {
		_ = c.AbortWithError(http.StatusBadRequest, err)
		return
	}

	rating, err := strconv.Atoi(c.Query("rating"))
	if err != nil {
		_ = c.AbortWithError(http.StatusBadRequest, err)
		return
	}

	scene, err := controller.Service.LearnLine(index, fsrs.Rating(rating), id)
	if err != nil {
		abortWithMappedError(c, err)
		return
	}

	c.JSON(http.StatusOK, scene.ToDto(controller.FSRS))
}
